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
const MAX_PLAYERS = 15;

// ---------- קרדיטים (כבוי כברירת מחדל: PREMIUM=1 מפעיל) ----------
const PREMIUM = process.env.PREMIUM === '1';
const FREE_GAMES = (process.env.FREE_GAMES || 'friends,mostlikely,scale').split(',');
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
const ai = require('./lib/ai');
const GAMES = Object.fromEntries(
  // 'charta' (חארטה הרגילה) מוסתרת מהתפריט, אבל הקוד והמאגר נשארו. כדי להחזיר אותה, מוסיפים אותה לרשימה
  ['friends', 'punch', 'mostlikely', 'bomb', 'draw', 'spy', 'scale', 'oneword'].map(id => [id, require(`./games/${id}`)])
);
// חבילות נושא: data/packs/*.json – לכל חבילה תוכן לחלק מהמשחקים
const THEME_PACKS = fs.readdirSync(path.join(__dirname, 'data/packs')).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(__dirname, 'data/packs', f), 'utf8')))
  .sort((a, b) => (a.order || 0) - (b.order || 0));
const packsFor = gameId => THEME_PACKS.filter(pk => Array.isArray(pk[gameId]) && pk[gameId].length)
  .map(pk => ({ id: pk.id, name: pk.name, emoji: pk.emoji }));
const GAME_LIST = Object.values(GAMES).map(g => ({
  id: g.id, name: g.name, emoji: g.emoji, desc: g.desc, minPlayers: g.minPlayers, maxPlayers: MAX_PLAYERS, rounds: g.rounds,
  premium: isPremium(g.id),
  spicy: !!g.spicy, // יש גרסת 🌶️ 18+
  mainSec: Math.round(g.mainMs / 1000), // הזמן של שלב התשובה העיקרי (לבחירת זמן)
  custom: g.custom || null,              // אפשר לכתוב שאלות משלכם לפני המשחק
  packs: packsFor(g.id),                 // חבילות נושא זמינות
}));
const COMPOSE_MS = 60_000;               // זמן לכתוב שאלות משלכם
const CUSTOM_MAX_LEN = 70;
// אוואטארים מיוחדים שנפתחים לפי ניצחונות של החבר'ה (נשמרים במסך הראשי)
const SPECIAL_TOPS = [{ t: 9, wins: 1, name: 'זר דפנה' }, { t: 10, wins: 3, name: 'כוכב זהב' }, { t: 11, wins: 5, name: 'גביע' }];
// אפשרויות זמן לסיבוב: מכפיל לשלבי התשובה (לא לשלבי התוצאות)
const TIME_OPTIONS = [0.5, 0.75, 1, 1.5, 2];
const clampTime = t => (TIME_OPTIONS.includes(Number(t)) ? Number(t) : 1);
const MAIN_PHASE_MIN_MS = 20_000; // טיימרים מהאורך הזה ומעלה הם שלבי תשובה, והם מושפעים מבחירת הזמן
const LOBBY_GRACE_MS = 90_000;    // מי שהתנתק בלובי נשאר בחדר דקה וחצי, כדי שיוכל לחזור
const AVATAR = { colors: 27, eyes: 13, mouths: 10, bodies: 6 };
// אביזרים רגילים (9–11 שמורים לאביזרים מיוחדים שנפתחים בניצחונות)
const REG_TOPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 13, 14, 15, 16, 17, 18, 19, 20];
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

const phaseMs = (room, ms) => ms * SCALE * (ms >= MAIN_PHASE_MIN_MS ? room.timeMul || 1 : 1);

function setTimer(room, ms, fn) {
  clearTimer(room);
  const scaled = phaseMs(room, ms);
  room.deadline = Date.now() + scaled;
  room.timer = setTimeout(() => { room.timer = null; room.deadline = null; fn(); }, scaled);
}

// הכלים שכל משחק מקבל כדי לנהל את עצמו
function api(room) {
  return {
    broadcast: () => broadcast(room),
    timer: (ms, fn) => setTimer(room, ms, fn),
    clearTimer: () => clearTimer(room),
    active: () => connectedPlayers(room).filter(p => !p.late),
    // מי שהצטרף באמצע משחק נכנס לפעולה בתחילת הסיבוב הבא. מחזיר את מי שנכנס עכשיו
    release: () => {
      const ids = [];
      for (const p of room.players.values()) if (p.late) { p.late = false; ids.push(p.id); }
      return ids;
    },
    player: id => room.players.get(id),
    name: id => room.players.get(id)?.name,
    addScore: (id, n) => { const p = room.players.get(id); if (p) p.score += n; },
    // ניקוד לפי מהירות: מי שעונה מיד מקבל את כל הנקודות, מי שעונה ברגע האחרון – חצי
    speed: (base, since, ms, at = Date.now()) => {
      const used = Math.min(1, Math.max(0, (at - since) / phaseMs(room, ms)));
      return Math.round((base * (1 - used / 2)) / 10) * 10;
    },
    // טיימר נוסף שלא מחליף את טיימר השלב (למשל רמזים בציור)
    after: (ms, fn) => setTimeout(fn, ms * SCALE * (room.timeMul || 1)),
    // חפיסה שמעדיפה פריטים שעוד לא הופיעו בחדר הזה (וגם במשחקים קודמים על אותו מסך)
    deck: src => makeDeck(room, src),
    // רגע מצחיק לסיכום הערב
    highlight: (text, weight = 1) => {
      if (!room.night) return;
      room.night.highlights.push({ gameId: room.gameId, text: String(text).slice(0, 140), weight });
      if (room.night.highlights.length > 200) room.night.highlights.shift();
    },
    // אירוע מהיר לכולם (בלי לשלוח את כל המצב) – למשל קווי ציור
    emit: (event, data, exceptPlayerId) => {
      if (room.hostSocket) io.to(room.hostSocket).emit(event, data);
      for (const p of room.players.values()) {
        if (p.connected && p.socketId && p.id !== exceptPlayerId) io.to(p.socketId).emit(event, data);
      }
    },
  };
}

// ---------- בלי חזרות ----------
// לכל פריט יש טביעה קצרה. המסך הראשי שומר את הטביעות של מה שכבר הופיע, וכך גם מחר הם יגיעו אחרונים
const hashCache = new Map();
function itemHash(item) {
  const key = typeof item === 'string' ? item : JSON.stringify(item);
  let h = hashCache.get(key);
  if (!h) { h = crypto.createHash('sha1').update(key).digest('hex').slice(0, 10); hashCache.set(key, h); }
  return h;
}
class Deck extends Array {
  pop() {
    const x = super.pop();
    if (x !== undefined && this.room) markSeen(this.room, x);
    return x;
  }
}
function markSeen(room, item) {
  const h = itemHash(item);
  if (room.seen.has(h)) return;
  room.seen.add(h);
  if (room.hostSocket) io.to(room.hostSocket).emit('seen', h);
}
function makeDeck(room, src) {
  const { shuffle } = require('./lib/util');
  const fresh = [], old = [];
  for (const x of src) (room.seen.has(itemHash(x)) ? old : fresh).push(x);
  // מושכים מהסוף, אז מה שחדש נמצא בסוף
  const d = Deck.from([...shuffle(old), ...shuffle(fresh)]);
  d.room = room;
  return d;
}

const winsOf = (room, name) => room.groupWins?.[normalize(name)] || 0;
const unlockedTops = (room, name) => SPECIAL_TOPS.filter(x => winsOf(room, name) >= x.wins);

function newAvatar(room, keepColor, name, best = false) {
  const r = n => Math.floor(Math.random() * n);
  const special = name ? unlockedTops(room, name).map(x => x.t) : [];
  const tops = [...REG_TOPS, ...special];
  const t = best && special.length ? special[special.length - 1] : tops[r(tops.length)];
  const used = new Set([...room.players.values()].map(p => p.avatar?.c));
  let c = keepColor;
  if (c == null) {
    const free = [...Array(AVATAR.colors).keys()].filter(i => !used.has(i));
    c = free.length ? free[r(free.length)] : r(AVATAR.colors);
  }
  return { c, e: r(AVATAR.eyes), m: r(AVATAR.mouths), t, b: r(AVATAR.bodies) };
}

const visible = room => [...room.players.values()].filter(p => !p.kicked);

function view(room, player) {
  const v = {
    code: room.code,
    phase: room.phase,            // lobby | countdown | playing
    gameId: room.gameId,
    rounds: room.rounds,
    spicy: !!room.spicy,
    timeMul: room.timeMul || 1,
    timeOptions: TIME_OPTIONS,
    custom: !!room.custom,
    pack: room.pack || null,
    games: GAME_LIST,
    focus: room.focus || 0,
    premium: PREMIUM ? { enabled: true, packs: PACKS } : null,
    countdown: room.countdown || null,
    compose: room.compose ? {
      gameId: room.compose.o.gameId, label: GAMES[room.compose.o.gameId].custom,
      done: [...room.compose.done], count: [...room.compose.items.values()].reduce((n, a) => n + a.length, 0),
    } : null,
    night: nightView(room),
    vipId: room.vipId,
    remainingMs: room.deadline ? Math.max(0, room.deadline - Date.now()) : null,
    players: visible(room).map(p => ({ id: p.id, name: p.name, score: p.score, connected: p.connected, avatar: p.avatar })),
  };
  if (room.phase === 'playing' && room.g) v.g = GAMES[room.gameId].view(room, player || null);
  if (player) {
    v.me = { id: player.id, name: player.name, score: player.score, isVip: room.vipId === player.id, avatar: player.avatar, late: !!player.late,
      unlocks: unlockedTops(room, player.name).map(x => x.name), wins: winsOf(room, player.name), credits: PREMIUM ? creditsOf(player.walletId) : null,
      tops: [...REG_TOPS, ...unlockedTops(room, player.name).map(x => x.t)] };
    if (room.compose) v.me.composed = room.compose.done.has(player.id);
  }
  return v;
}

// ---------- סיכום הערב ----------
function recordGame(room) {
  const g = room.g;
  if (!g || g._recorded || !room.night) return;
  g._recorded = true;
  const ranked = visible(room).filter(p => p.score > 0).sort((a, b) => b.score - a.score);
  // תיקו במקום הראשון: כולם מנצחים
  const winners = ranked.filter(p => ranked[0] && p.score === ranked[0].score);
  room.night.games.push({
    gameId: room.gameId,
    top: ranked.slice(0, 3).map(p => ({ name: p.name, score: p.score, avatar: p.avatar })),
    winners: winners.map(p => p.name),
  });
  for (const p of ranked) room.night.totals[p.name] = (room.night.totals[p.name] || 0) + p.score;
  for (const w of winners) room.night.wins[w.name] = (room.night.wins[w.name] || 0) + 1;
  refreshSummary(room);
}

// 🤖 סיכום הערב של ה-AI – נכתב מחדש אחרי כל משחק (רק אם יש מפתח)
function refreshSummary(room) {
  const n = room.night;
  if (!n || !ai.enabled()) return;
  const count = n.games.length;
  const gameName = id => GAMES[id]?.name || id;
  const lines = [
    `משחקים שהיו הערב (${count}):`,
    ...n.games.map(x => `- ${gameName(x.gameId)}: ${x.winners && x.winners.length ? 'ניצחו ' + x.winners.join(' ו') : 'אין מנצח'}; מובילים: ${x.top.map(t => `${t.name} ${t.score}`).join(', ')}`),
    `ניצחונות בערב: ${Object.entries(n.wins).map(([k, v]) => `${k} ${v}`).join(', ') || 'אין'}`,
    `נקודות בערב: ${Object.entries(n.totals).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`,
    'רגעים מהערב:',
    ...[...n.highlights].sort((a, b) => b.weight - a.weight).slice(0, 10).map(h => `- (${gameName(h.gameId)}) ${h.text}`),
  ];
  ai.summarizeNight(lines.join('\n')).then(text => {
    if (!text || room.night !== n || n.games.length !== count) return;
    n.summary = text;
    broadcast(room);
  });
}
function nightView(room) {
  const n = room.night;
  if (!n || !n.games.length) return null;
  const avatarOf = name => visible(room).find(p => p.name === name)?.avatar
    || n.games.flatMap(x => x.top).find(t => t.name === name)?.avatar || null;
  const champs = Object.keys(n.totals).sort((a, b) => (n.wins[b] || 0) - (n.wins[a] || 0) || n.totals[b] - n.totals[a]);
  // הרגעים הכי טובים: עד אחד מכל משחק, לפי משקל
  const best = [];
  const seenGame = new Set();
  for (const h of [...n.highlights].sort((a, b) => b.weight - a.weight)) {
    if (seenGame.has(h.gameId) && best.length < 2) continue;
    if (best.some(b => b.text === h.text)) continue;
    best.push(h); seenGame.add(h.gameId);
    if (best.length >= 3) break;
  }
  return {
    startedAt: n.startedAt,
    games: n.games.map(x => ({ gameId: x.gameId, winners: x.winners || (x.top[0] ? [x.top[0].name] : []),
      winner: x.top[0] ? { ...x.top[0], avatar: avatarOf(x.top[0].name) || x.top[0].avatar } : null })),
    champion: champs[0] ? { name: champs[0], wins: n.wins[champs[0]] || 0, points: n.totals[champs[0]], avatar: avatarOf(champs[0]) } : null,
    board: champs.slice(0, 8).map(name => ({ name, wins: n.wins[name] || 0, points: n.totals[name], avatar: avatarOf(name) })),
    highlights: best.map(h => ({ gameId: h.gameId, text: h.text })),
    summary: n.summary || null,
  };
}

function broadcast(room) {
  room.lastActive = Date.now();
  if (room.phase === 'playing' && room.g?.phase === 'end') recordGame(room);
  if (room.hostSocket) io.to(room.hostSocket).emit('state', view(room, null));
  for (const p of room.players.values()) {
    if (p.connected && p.socketId) io.to(p.socketId).emit('state', view(room, p));
  }
}

// o = { gameId, rounds, random, spicy, time, custom, pack }
function startGame(room, o, customItems = []) {
  const game = GAMES[o.gameId];
  room.gameId = o.gameId;
  room.rounds = o.rounds;
  room.spicy = o.spicy;
  room.timeMul = o.time;
  room.pack = o.pack || null;
  room.custom = !!o.custom;
  room.phase = 'playing';
  for (const p of room.players.values()) p.late = false;
  room.countdown = null;
  room.compose = null;
  for (const p of room.players.values()) p.score = 0;
  const pack = o.pack ? THEME_PACKS.find(pk => pk.id === o.pack)?.[o.gameId] : null;
  game.start(room, api(room), { rounds: o.rounds, spicy: o.spicy, pack: pack || null, custom: customItems });
}

// לפני המשחק: כל אחד כותב שאלות משלו, והן מתערבבות במשחק
function startCompose(room, o) {
  room.phase = 'compose';
  room.countdown = null;
  room.timeMul = o.time;
  room.compose = { o, items: new Map(), done: new Set() };
  setTimer(room, COMPOSE_MS, () => finishCompose(room));
  broadcast(room);
}
function finishCompose(room) {
  if (!room.compose) return;
  const items = [];
  for (const [id, texts] of room.compose.items) for (const text of texts) items.push({ text, by: id, name: room.players.get(id)?.name || '' });
  startGame(room, room.compose.o, items);
}

// ספירה לאחור לפני המשחק (ואם נבחר "אקראי" – קודם סיבוב מכונת מזל)
function countdown(room, o) {
  const total = COUNTDOWN_MS + (o.random ? RANDOM_SPIN_MS : 0);
  room.phase = 'countdown';
  room.gameId = o.gameId;
  room.g = null;
  room.timeMul = 1; // הספירה עצמה לא מושפעת
  if (!room.night) room.night = { startedAt: Date.now(), games: [], highlights: [], totals: {}, wins: {} };
  const packInfo = o.pack ? THEME_PACKS.find(pk => pk.id === o.pack) : null;
  room.countdown = { ...o, pack: packInfo ? { name: packInfo.name, emoji: packInfo.emoji } : null, totalMs: total * SCALE, spinMs: o.random ? RANDOM_SPIN_MS * SCALE : 0 };
  setTimer(room, total, () => (o.custom && GAMES[o.gameId].custom ? startCompose(room, o) : startGame(room, o)));
  broadcast(room);
}

function backToMenu(room) {
  clearTimer(room);
  if (room.g && GAMES[room.gameId]?.stop) GAMES[room.gameId].stop(room);
  room.phase = 'lobby';
  room.g = null;
  for (const p of room.players.values()) p.late = false;
  room.countdown = null;
  room.compose = null;
  room.spicy = false;
  room.timeMul = 1;
  for (const p of room.players.values()) p.score = 0;
  // מי שהועף יוצא. מי שהתנתק מקבל עוד דקה וחצי לחזור
  for (const [id, p] of room.players) {
    if (p.kicked) room.players.delete(id);
    else if (!p.connected) p.leftAt = Date.now();
  }
  if (!room.players.get(room.vipId)?.connected) room.vipId = connectedPlayers(room)[0]?.id || null;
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

  socket.on('host:create', ({ seen } = {}, ack) => {
    const code = makeCode();
    const room = {
      code, hostSocket: socket.id, players: new Map(), vipId: null,
      phase: 'lobby', gameId: null, g: null, timeMul: 1, banned: new Set(), bannedNames: new Set(),
      seen: new Set(Array.isArray(seen) ? seen.slice(-6000).map(String) : []),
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
    if (playerId && room.banned.has(playerId)) return reply(ack, { ok: false, kicked: true, error: 'הוצאת מהחדר הזה 🚪' });

    const reclaim = p => {
      // אם השחקן פתוח גם בטלפון אחר, הישן מתנתק
      if (p.socketId && p.socketId !== socket.id) {
        const old = io.sockets.sockets.get(p.socketId);
        if (old) { old.data = {}; old.emit('replaced'); }
      }
      p.socketId = socket.id;
      p.connected = true;
      if (wid) p.walletId = wid;
      p.leftAt = null;
      if (!room.vipId || !room.players.get(room.vipId)?.connected) room.vipId = p.id;
      socket.data = { role: 'player', code: room.code, playerId: p.id };
      reply(ack, { ok: true, playerId: p.id, code: room.code, back: true });
      broadcast(room);
      if (room.phase === 'playing' && room.g && GAMES[room.gameId].playerBack) GAMES[room.gameId].playerBack(room, api(room), p);
    };

    // חזרה של שחקן קיים (רענון דף / ניתוק)
    if (playerId && room.players.get(playerId) && !room.players.get(playerId).kicked) return reclaim(room.players.get(playerId));

    const clean = String(name || '').trim().slice(0, 12);
    if (!clean) return reply(ack, { ok: false, error: 'צריך לכתוב שם' });
    // חזרה עם אותו שם (למשל מדפדפן אחר) – מקבלים בחזרה את השחקן והניקוד
    const same = [...room.players.values()].find(p => normalize(p.name) === normalize(clean));
    if ((same && same.kicked) || room.bannedNames.has(normalize(clean))) return reply(ack, { ok: false, error: 'השם הזה הוצא מהחדר 🚪' });
    if (same && !same.connected) return reclaim(same);
    if (room.players.size >= MAX_PLAYERS) return reply(ack, { ok: false, error: `החדר מלא (${MAX_PLAYERS} שחקנים)` });
    if ([...room.players.values()].some(p => normalize(p.name) === normalize(clean))) {
      return reply(ack, { ok: false, error: 'השם הזה כבר תפוס' });
    }

    const id = crypto.randomUUID();
    // הצטרפות באמצע משחק: נכנסים בסיבוב הבא (בינתיים רואים מסך המתנה)
    room.players.set(id, { id, name: clean, score: 0, socketId: socket.id, connected: true, walletId: wid, avatar: newAvatar(room, null, clean, true), late: room.phase === 'playing' });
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
  socket.on('vip:start', ({ gameId, rounds, spicy, time, custom, pack } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player) return reply(ack, { ok: false });
    if (room.vipId !== player.id) return reply(ack, { ok: false, error: 'רק ה-VIP 👑 בוחר משחק' });
    const busy = room.phase === 'countdown' || room.phase === 'compose' || (room.phase === 'playing' && room.g?.phase !== 'end');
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
    const okPack = !random && pack && packsFor(gameId).some(pk => pk.id === pack) ? pack : null;
    countdown(room, {
      gameId, random,
      rounds: clampRounds(game, random ? undefined : rounds),
      spicy: !random && !okPack && !!game.spicy && spicy === true,
      time: random ? 1 : clampTime(time),
      custom: !random && !!game.custom && custom === true,
      pack: okPack,
    });
  });

  // כתיבת שאלות משלכם (לפני המשחק)
  socket.on('compose:submit', ({ texts, skip } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player || room.phase !== 'compose' || !room.compose) return reply(ack, { ok: false });
    const lim = GAMES[room.compose.o.gameId].custom.count || 2;
    const clean = skip ? [] : (Array.isArray(texts) ? texts : []).map(t => String(t || '').trim().replace(/\s+/g, ' ').slice(0, CUSTOM_MAX_LEN)).filter(Boolean).slice(0, lim);
    if (!skip && !clean.length) return reply(ack, { ok: false, error: 'כתבו לפחות שאלה אחת, או דלגו' });
    room.compose.items.set(player.id, clean);
    room.compose.done.add(player.id);
    reply(ack, { ok: true });
    if (connectedPlayers(room).every(p => room.compose.done.has(p.id))) finishCompose(room);
    else broadcast(room);
  });

  // המסך הראשי שולח כמה ניצחונות יש לכל אחד מהחבר'ה (נשמר אצלו בין ערבים)
  socket.on('host:group', ({ wins } = {}) => {
    const room = rooms.get(socket.data.code);
    if (!room || room.hostSocket !== socket.id || !wins || typeof wins !== 'object') return;
    room.groupWins = {};
    for (const [k, v] of Object.entries(wins).slice(0, 300)) room.groupWins[normalize(k)] = Math.max(0, Math.min(9999, Number(v) || 0));
    // מי שפתח עכשיו אוואטאר מיוחד מקבל אותו מיד
    for (const p of room.players.values()) {
      const best = unlockedTops(room, p.name).pop();
      if (best && !p.avatar?.gotSpecial?.includes(best.t)) {
        p.avatar = { ...p.avatar, t: best.t, gotSpecial: [...(p.avatar?.gotSpecial || []), best.t] };
      }
    }
    broadcast(room);
  });

  // ה-VIP מעביר את התפקיד לשחקן אחר (מחובר)
  socket.on('vip:transfer', ({ playerId } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player || room.vipId !== player.id) return reply(ack, { ok: false });
    const target = room.players.get(playerId);
    if (!target || target.kicked || target.id === player.id) return reply(ack, { ok: false });
    if (!target.connected) return reply(ack, { ok: false, error: 'השחקן לא מחובר כרגע' });
    room.vipId = target.id;
    if (target.socketId) io.to(target.socketId).emit('vip:you', { from: player.name });
    reply(ack, { ok: true });
    broadcast(room);
  });

  // ה-VIP מוציא שחקן מהחדר. השחקן לא יכול לחזור לאותו חדר
  socket.on('vip:kick', ({ playerId } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player || room.vipId !== player.id) return reply(ack, { ok: false });
    const target = room.players.get(playerId);
    if (!target || target.kicked) return reply(ack, { ok: false });
    if (target.id === player.id) return reply(ack, { ok: false, error: 'אי אפשר להוציא את עצמך' });
    room.banned.add(target.id);
    room.bannedNames.add(normalize(target.name));
    if (target.socketId) {
      const s = io.sockets.sockets.get(target.socketId);
      if (s) { s.data = {}; s.emit('kicked'); }
    }
    target.connected = false;
    target.socketId = null;
    if (room.phase === 'lobby' || room.phase === 'countdown') room.players.delete(target.id);
    else target.kicked = true; // באמצע משחק נשאר בצד עד סוף המשחק, כדי לא לשבור את הסיבוב
    reply(ack, { ok: true });
    broadcast(room);
    if (room.phase === 'playing' && room.g) GAMES[room.gameId].playerLeft(room, api(room));
  });

  // עיצוב אישי, שלושה כפתורים נפרדים: פרצוף (גוף, עיניים, פה), אביזר, צבע
  socket.on('player:avatar', (_, ack) => {
    const { room, player } = ctx();
    if (!room || !player) return reply(ack, { ok: false });
    const a = player.avatar || newAvatar(room, null, player.name);
    const r = n => Math.floor(Math.random() * n);
    let face;
    do { face = { b: r(AVATAR.bodies), e: r(AVATAR.eyes), m: r(AVATAR.mouths) }; }
    while (face.b === a.b && face.e === a.e && face.m === a.m);
    player.avatar = { ...a, ...face };
    reply(ack, { ok: true });
    broadcast(room);
  });
  // עורך אוואטאר: בוחרים בדיוק את החלק הרצוי (צבע, גוף, עיניים, פה, אביזר)
  socket.on('player:avatarSet', ({ part, value } = {}, ack) => {
    const { room, player } = ctx();
    if (!room || !player) return reply(ack, { ok: false });
    const v = Math.floor(+value);
    const max = { c: AVATAR.colors, b: AVATAR.bodies, e: AVATAR.eyes, m: AVATAR.mouths }[part];
    if (part === 't') {
      const allowed = [...REG_TOPS, ...unlockedTops(room, player.name).map(x => x.t)];
      if (!allowed.includes(v)) return reply(ack, { ok: false, error: 'האביזר הזה עוד נעול 🔒' });
    } else if (!max || !(v >= 0 && v < max)) return reply(ack, { ok: false });
    if (part === 'c' && [...room.players.values()].some(p => p !== player && !p.kicked && p.avatar?.c === v)) {
      return reply(ack, { ok: false, error: 'מישהו אחר כבר בחר את הצבע הזה' });
    }
    player.avatar = { ...player.avatar, [part]: v };
    reply(ack, { ok: true });
    broadcast(room);
  });
  socket.on('player:top', (_, ack) => {
    const { room, player } = ctx();
    if (!room || !player) return reply(ack, { ok: false });
    const allowed = [...REG_TOPS, ...unlockedTops(room, player.name).map(x => x.t)];
    const i = allowed.indexOf(player.avatar?.t);
    player.avatar = { ...player.avatar, t: allowed[(i + 1) % allowed.length] };
    reply(ack, { ok: true });
    broadcast(room);
  });
  socket.on('player:color', (_, ack) => {
    const { room, player } = ctx();
    if (!room || !player) return reply(ack, { ok: false });
    const used = new Set([...room.players.values()].filter(p => p !== player).map(p => p.avatar?.c));
    let c = player.avatar.c;
    for (let k = 1; k <= AVATAR.colors; k++) { const n = (player.avatar.c + k) % AVATAR.colors; if (!used.has(n)) { c = n; break; } }
    player.avatar = { ...player.avatar, c };
    reply(ack, { ok: true });
    broadcast(room);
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
      player.leftAt = Date.now();
      if (room.compose && connectedPlayers(room).length && connectedPlayers(room).every(p => room.compose.done.has(p.id))) finishCompose(room);
      if (room.vipId === player.id || !room.players.has(room.vipId)) {
        room.vipId = connectedPlayers(room)[0]?.id || room.vipId;
      }
      broadcast(room);
      if (room.phase === 'playing' && room.g) GAMES[room.gameId].playerLeft(room, api(room));
    } else if (socket.data?.role === 'host' && room.hostSocket === socket.id) {
      room.hostSocket = null;
    }
  });
});

// בלובי: מי שהתנתק ולא חזר תוך דקה וחצי יוצא מהחדר
setInterval(() => {
  for (const room of rooms.values()) {
    if (room.phase !== 'lobby') continue;
    let changed = false;
    for (const [id, p] of room.players) {
      if (!p.connected && p.leftAt && Date.now() - p.leftAt > LOBBY_GRACE_MS) { room.players.delete(id); changed = true; }
    }
    if (changed) {
      if (!room.players.get(room.vipId)?.connected) room.vipId = connectedPlayers(room)[0]?.id || null;
      broadcast(room);
    }
  }
}, 5_000).unref();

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
