// קומזיץ – שרת משחקי המסיבה
// מסך ראשי (טלוויזיה/מחשב) פותח חדר, השחקנים מצטרפים מהטלפון עם קוד בן 4 ספרות,
// וה-VIP (מי שהצטרף ראשון) בוחר משחק מהתפריט.

const express = require('express');
const http = require('http');
const path = require('path');
const os = require('os');
const fs = require('fs');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { Server } = require('socket.io');
const { normalize } = require('./lib/util');

// ---------- הגדרות ----------
const PORT = Number(process.env.PORT) || 3000;
const SCALE = Number(process.env.TIME_SCALE) || 1; // לבדיקות: 0.1 = כל הטיימרים מהירים פי 10
const MAX_PLAYERS = 8;

// ---------- קרדיטים (כבוי כברירת מחדל: PREMIUM=1 מפעיל) ----------
const PREMIUM = process.env.PREMIUM === '1';
const FREE_GAMES = (process.env.FREE_GAMES || 'charta,mostlikely,scale').split(',');
// מחירים לתצוגה; התשלום עצמו כרגע במצב הדגמה – עד שמחברים ספק תשלומים
const PACKS = [
  { id: 'p15', credits: 15, price: '₪5' },
  { id: 'p40', credits: 40, price: '₪10', tag: 'הכי משתלם' },
];
const WALLETS_FILE = path.join(__dirname, 'data', 'wallets.json');
const wallets = new Map(Object.entries((() => { try { return JSON.parse(fs.readFileSync(WALLETS_FILE, 'utf8')); } catch { return {}; } })()));
let saveTimer = null;
function saveWallets() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { fs.writeFileSync(WALLETS_FILE, JSON.stringify(Object.fromEntries(wallets))); } catch {}
  }, 500);
}
const creditsOf = id => (id && wallets.get(id)) || 0;
const isPremium = gameId => PREMIUM && !FREE_GAMES.includes(gameId);

// ---------- המשחקים ----------
// כל משחק הוא מודול בתיקייה games/ עם: id, name, emoji, desc, minPlayers, start, action, view, playerLeft
const GAMES = Object.fromEntries(
  ['charta', 'punch', 'mostlikely', 'draw', 'spy', 'twotruths', 'scale'].map(id => [id, require(`./games/${id}`)])
);
const GAME_LIST = Object.values(GAMES).map(g => ({
  id: g.id, name: g.name, emoji: g.emoji, desc: g.desc, minPlayers: g.minPlayers, rounds: g.rounds,
  premium: isPremium(g.id),
  spicy: !!g.spicy, // יש גרסת 🌶️ 18+
}));
const COUNTDOWN_MS = 3_600;        // הקפצה + 3, 2, 1
const RANDOM_SPIN_MS = 1_600;      // "מכונת מזל" לפני משחק אקראי
const clampRounds = (game, n) => {
  const r = game.rounds;
  const v = Math.round(Number(n));
  return Number.isFinite(v) ? Math.min(r.max, Math.max(r.min, v)) : r.def;
};

// ---------- שרת ----------
const app = express();
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal) return a.address;
    }
  }
  return null;
}

app.get('/api/info', (req, res) => {
  const ip = lanAddress();
  res.json({ lanBase: ip ? `http://${ip}:${PORT}` : null });
});

app.get('/qr.svg', async (req, res) => {
  const data = String(req.query.d || '').slice(0, 300);
  if (!data) return res.status(400).end();
  try {
    const svg = await QRCode.toString(data, { type: 'svg', margin: 1, color: { dark: '#1b1035', light: '#ffffff' } });
    res.type('image/svg+xml').send(svg);
  } catch {
    res.status(500).end();
  }
});

const server = http.createServer(app);
const io = new Server(server);

// ---------- חדרים ----------
const rooms = new Map();

function makeCode() {
  let code;
  do { code = String(Math.floor(1000 + Math.random() * 9000)); } while (rooms.has(code));
  return code;
}

const connectedPlayers = room => [...room.players.values()].filter(p => p.connected);

function clearTimer(room) {
  if (room.timer) clearTimeout(room.timer);
  room.timer = null;
  room.deadline = null;
}

function setTimer(room, ms, fn) {
  clearTimer(room);
  const scaled = ms * SCALE;
  room.deadline = Date.now() + scaled;
  room.timer = setTimeout(() => { room.timer = null; room.deadline = null; fn(); }, scaled);
}

// הכלים שכל משחק מקבל כדי לנהל את עצמו
function api(room) {
  return {
    broadcast: () => broadcast(room),
    timer: (ms, fn) => setTimer(room, ms, fn),
    clearTimer: () => clearTimer(room),
    active: () => connectedPlayers(room),
    player: id => room.players.get(id),
    name: id => room.players.get(id)?.name,
    addScore: (id, n) => { const p = room.players.get(id); if (p) p.score += n; },
    // ניקוד לפי מהירות: מי שעונה מיד מקבל את כל הנקודות, מי שעונה ברגע האחרון – חצי
    speed: (base, since, ms, at = Date.now()) => {
      const used = Math.min(1, Math.max(0, (at - since) / (ms * SCALE)));
      return Math.round((base * (1 - used / 2)) / 10) * 10;
    },
    // טיימר נוסף שלא מחליף את טיימר השלב (למשל רמזים בציור)
    after: (ms, fn) => setTimeout(fn, ms * SCALE),
    // אירוע מהיר לכולם (בלי לשלוח את כל המצב) – למשל קווי ציור
    emit: (event, data, exceptPlayerId) => {
      if (room.hostSocket) io.to(room.hostSocket).emit(event, data);
      for (const p of room.players.values()) {
        if (p.connected && p.socketId && p.id !== exceptPlayerId) io.to(p.socketId).emit(event, data);
      }
    },
  };
}

function view(room, player) {
  const v = {
    code: room.code,
    phase: room.phase,            // lobby | countdown | playing
    gameId: room.gameId,
    rounds: room.rounds,
    spicy: !!room.spicy,
    games: GAME_LIST,
    focus: room.focus || 0,
    premium: PREMIUM ? { enabled: true, packs: PACKS } : null,
    countdown: room.countdown || null,
    vipId: room.vipId,
    remainingMs: room.deadline ? Math.max(0, room.deadline - Date.now()) : null,
    players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, score: p.score, connected: p.connected })),
  };
  if (room.phase === 'playing' && room.g) v.g = GAMES[room.gameId].view(room, player || null);
  if (player) v.me = { id: player.id, name: player.name, score: player.score, isVip: room.vipId === player.id, credits: PREMIUM ? creditsOf(player.walletId) : null };
  return v;
}

function broadcast(room) {
  room.lastActive = Date.now();
  if (room.hostSocket) io.to(room.hostSocket).emit('state', view(room, null));
  for (const p of room.players.values()) {
    if (p.connected && p.socketId) io.to(p.socketId).emit('state', view(room, p));
  }
}

function startGame(room, gameId, rounds, spicy) {
  const game = GAMES[gameId];
  room.gameId = gameId;
  room.rounds = rounds;
  room.spicy = spicy;
  room.phase = 'playing';
  room.countdown = null;
  for (const p of room.players.values()) p.score = 0;
  game.start(room, api(room), { rounds, spicy });
}

// ספירה לאחור לפני המשחק (ואם נבחר "אקראי" – קודם סיבוב מכונת מזל)
function countdown(room, gameId, rounds, random, spicy = false) {
  const total = COUNTDOWN_MS + (random ? RANDOM_SPIN_MS : 0);
  room.phase = 'countdown';
  room.gameId = gameId;
  room.g = null;
  room.countdown = { gameId, rounds, random, spicy, totalMs: total * SCALE, spinMs: random ? RANDOM_SPIN_MS * SCALE : 0 };
  setTimer(room, total, () => startGame(room, gameId, rounds, spicy));
  broadcast(room);
}

function backToMenu(room) {
  clearTimer(room);
  if (room.g && GAMES[room.gameId]?.stop) GAMES[room.gameId].stop(room);
  room.phase = 'lobby';
  room.g = null;
  room.countdown = null;
  room.spicy = false;
  for (const p of room.players.values()) p.score = 0;
  // מי שהתנתק במהלך המשחק יוצא מהחדר
  for (const [id, p] of room.players) if (!p.connected) room.players.delete(id);
  if (!room.players.has(room.vipId)) room.vipId = connectedPlayers(room)[0]?.id || null;
  broadcast(room);
}

// ---------- חיבורים ----------
io.on('connection', socket => {
  const ctx = () => {
    const d = socket.data || {};
    const room = rooms.get(d.code);
    const player = room && d.playerId ? room.players.get(d.playerId) : null;
    return { room, player };
  };
  const reply = (ack, payload) => { if (typeof ack === 'function') ack(payload); };

  socket.on('host:create', (_, ack) => {
    const code = makeCode();
    const room = {
      code, hostSocket: socket.id, players: new Map(), vipId: null,
      phase: 'lobby', gameId: null, g: null,
      timer: null, deadline: null, lastActive: Date.now(),
    };
    rooms.set(code, room);
    socket.data = { role: 'host', code };
    reply(ack, { ok: true, code });
    broadcast(room);
  });

  socket.on('host:resume', ({ code } = {}, ack) => {
    const room = rooms.get(String(code));
    if (!room) return reply(ack, { ok: false });
    room.hostSocket = socket.id;
    socket.data = { role: 'host', code: room.code };
    reply(ack, { ok: true, code: room.code });
    broadcast(room);
  });

  socket.on('player:join', ({ code, name, playerId, walletId } = {}, ack) => {
    const wid = typeof walletId === 'string' && /^[\w-]{8,64}$/.test(walletId) ? walletId : null;
    const room = rooms.get(String(code || '').trim());
    if (!room) return reply(ack, { ok: false, error: 'לא מצאנו חדר עם הקוד הזה' });

    // חזרה של שחקן קיים (רענון דף / ניתוק)
    if (playerId && room.players.has(playerId)) {
      const p = room.players.get(playerId);
      p.socketId = socket.id;
      p.connected = true;
      if (wid) p.walletId = wid;
      if (!room.vipId) room.vipId = p.id;
      socket.data = { role: 'player', code: room.code, playerId };
      reply(ack, { ok: true, playerId, code: room.code });
      broadcast(room);
      return;
    }

    const clean = String(name || '').trim().slice(0, 12);
    if (!clean) return reply(ack, { ok: false, error: 'צריך לכתוב שם' });
    if (room.phase !== 'lobby') return reply(ack, { ok: false, error: 'יש משחק באמצע – חכו שייגמר' });
    if (room.players.size >= MAX_PLAYERS) return reply(ack, { ok: false, error: `החדר מלא (${MAX_PLAYERS} שחקנים)` });
    if ([...room.players.values()].some(p => normalize(p.name) === normalize(clean))) {
      return reply(ack, { ok: false, error: 'השם הזה כבר תפוס' });
    }

    const id = crypto.randomUUID();
    room.players.set(id, { id, name: clean, score: 0, socketId: socket.id, connected: true, walletId: wid });
    if (!room.vipId) room.vipId = id;
    socket.data = { role: 'player', code: room.code, playerId: id };
    reply(ack, { ok: true, playerId: id, code: room.code });
    broadcast(room);
  });

  // ה-VIP מדפדף בקרוסלה – המסך הראשי זז איתו
  socket.on('vip:focus', ({ index } = {}) => {
    const { room, player } = ctx();
    if (!room || !player || room.vipId !== player.id || room.phase !== 'lobby') return;
    const i = Math.round(Number(index));
    if (!(i >= 0 && i <= GAME_LIST.length) || i === room.focus) return;
    room.focus = i;
    broadcast(room);
  });

  // ה-VIP מתחיל משחק (מהתפריט, או "שוב" בסוף משחק). gameId יכול להיות 'random'
  socket.on('vip:start', ({ gameId, rounds, spicy } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player) return reply(ack, { ok: false });
    if (room.vipId !== player.id) return reply(ack, { ok: false, error: 'רק ה-VIP 👑 בוחר משחק' });
    const busy = room.phase === 'countdown' || (room.phase === 'playing' && room.g?.phase !== 'end');
    if (busy) return reply(ack, { ok: false, error: 'יש משחק באמצע' });
    const count = connectedPlayers(room).length;
    const random = gameId === 'random';
    const canPay = id => !isPremium(id) || creditsOf(player.walletId) >= 1;
    if (random) {
      // באקראי – רק משחקים שאפשר לשחק עכשיו (חינמיים, או שיש קרדיט)
      const options = Object.values(GAMES).filter(g => count >= g.minPlayers && canPay(g.id));
      if (!options.length) return reply(ack, { ok: false, error: 'צריך עוד שחקנים' });
      gameId = options[Math.floor(Math.random() * options.length)].id;
    }
    const game = GAMES[gameId];
    if (!game) return reply(ack, { ok: false, error: 'משחק לא מוכר' });
    if (count < game.minPlayers) {
      return reply(ack, { ok: false, error: `ב${game.name} צריך לפחות ${game.minPlayers} שחקנים` });
    }
    if (!canPay(gameId)) {
      return reply(ack, { ok: false, needCredits: true, error: `${game.name} הוא משחק פרימיום. צריך קרדיט אחד כדי לשחק 💎` });
    }
    if (isPremium(gameId)) {
      wallets.set(player.walletId, creditsOf(player.walletId) - 1);
      saveWallets();
    }
    reply(ack, { ok: true });
    // 🌶️ רק במשחקים שיש להם גרסה כזאת, ולא במשחק אקראי
    countdown(room, gameId, clampRounds(game, random ? undefined : rounds), random, !random && !!game.spicy && spicy === true);
  });

  // רכישת קרדיטים – כרגע מצב הדגמה (בלי חיוב אמיתי)
  socket.on('wallet:buy', ({ packId } = {}, ack) => {
    const { room, player } = ctx();
    if (!PREMIUM || !room || !player || !player.walletId) return reply(ack, { ok: false });
    const pack = PACKS.find(p => p.id === packId);
    if (!pack) return reply(ack, { ok: false });
    wallets.set(player.walletId, creditsOf(player.walletId) + pack.credits);
    saveWallets();
    reply(ack, { ok: true, added: pack.credits });
    broadcast(room);
  });

  // ה-VIP מאפס את המשחק (מהטלפון) וכולם חוזרים למסך הבית
  socket.on('vip:reset', (_, ack) => {
    const { room, player } = ctx();
    if (!room || !player || room.vipId !== player.id) return reply(ack, { ok: false });
    reply(ack, { ok: true });
    backToMenu(room);
  });

  socket.on('vip:menu', (_, ack) => {
    const { room, player } = ctx();
    if (!room || !player || room.vipId !== player.id) return reply(ack, { ok: false });
    reply(ack, { ok: true });
    backToMenu(room);
  });

  // כל פעולה בתוך משחק עוברת למודול של המשחק
  socket.on('game:action', ({ type, payload } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player || room.phase !== 'playing' || !room.g) return reply(ack, { ok: false });
    const res = GAMES[room.gameId].action(room, api(room), player, String(type || ''), payload || {});
    reply(ack, res || { ok: true });
  });

  socket.on('disconnect', () => {
    const { room, player } = ctx();
    if (!room) return;
    if (player && player.socketId === socket.id) {
      player.connected = false;
      if (room.phase === 'lobby') room.players.delete(player.id);
      if (room.vipId === player.id || !room.players.has(room.vipId)) {
        room.vipId = connectedPlayers(room)[0]?.id || (room.phase === 'lobby' ? null : room.vipId);
      }
      broadcast(room);
      if (room.phase === 'playing' && room.g) GAMES[room.gameId].playerLeft(room, api(room));
    } else if (socket.data?.role === 'host' && room.hostSocket === socket.id) {
      room.hostSocket = null;
    }
  });
});

// ניקוי חדרים נטושים (שעתיים בלי פעילות)
setInterval(() => {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000;
  for (const [code, room] of rooms) {
    if (room.lastActive < cutoff) { clearTimer(room); rooms.delete(code); }
  }
}, 10 * 60 * 1000).unref();

server.listen(PORT, () => {
  const ip = lanAddress();
  console.log(`🔥 קומזיץ רץ על http://localhost:${PORT}`);
  if (ip) console.log(`📱 טלפונים באותה רשת: http://${ip}:${PORT}/play`);
});
