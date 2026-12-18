// תצייר את זה – שחקן אחד מצייר בטלפון, כולם רואים על המסך ומנחשים
const { shuffle, normalize } = require('../lib/util');
const WORDS = require('../data/draw.json');

const DRAW_MS = 80_000;
const REVEAL_MS = 7_000;
const HINTS_AT = [0.45, 0.7];       // מתי לחשוף אות (חלק מזמן התור)
const DRAWER_POINTS = 200;          // לצייר, על כל מי שניחש
const GUESS_POINTS = 600;  // ניחוש מיידי; מי שמנחש בסוף התור מקבל חצי
const MAX_STROKES = 500;
const MAX_POINTS = 3000;

const mult = g => (g.turn === g.order.length ? 2 : 1);

// השוואה סלחנית: בלי רווחים, בלי ה' הידיעה בהתחלה
function same(a, b) {
  const v = s => {
    const n = normalize(s).replace(/\s/g, '');
    return [n, n.replace(/^ה/, '')];
  };
  const [a1, a2] = v(a), [b1, b2] = v(b);
  return a1 === b1 || a2 === b2;
}

function clearHints(g) {
  for (const t of g.hintTimers || []) clearTimeout(t);
  g.hintTimers = [];
}

function nextTurn(room, api) {
  const g = room.g;
  api.release();
  clearHints(g);
  g.turn++;
  // מדלגים על מי שהתנתק
  while (g.turn <= g.order.length && !api.player(g.order[g.turn - 1])?.connected) g.turn++;
  if (g.turn > g.order.length) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  if (!g.deck.length) g.deck = api.deck(WORDS);
  g.drawer = g.order[g.turn - 1];
  g.word = g.deck.pop();
  g.strokes = [];
  g.guessed = [];   // [{id, pts}]
  g.feed = [];      // ניחושים שגויים אחרונים
  g.revealed = new Set();
  g.phase = 'drawing';
  g.phaseAt = Date.now();

  const letters = [...g.word].map((ch, i) => (ch.trim() && ch !== '-' ? i : -1)).filter(i => i >= 0);
  const pool = shuffle(letters);
  g.hintTimers = HINTS_AT.map(f => api.after(DRAW_MS * f, () => {
    if (g.phase !== 'drawing' || pool.length <= 2) return;
    g.revealed.add(pool.pop());
    api.broadcast();
  }));

  api.timer(DRAW_MS, () => endTurn(room, api));
  api.broadcast();
}

function endTurn(room, api) {
  const g = room.g;
  clearHints(g);
  if (g.guessed.length) api.highlight(`${api.name(g.guessed[0].id)} זיהה/תה ראשון/ה את הציור של ${api.name(g.drawer)}: "${g.word}"`, 0.8);
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => nextTurn(room, api));
  api.broadcast();
}

function hint(g) {
  return [...g.word].map((ch, i) => (!ch.trim() ? ' ' : ch === '-' ? '-' : g.revealed.has(i) ? ch : '_')).join('');
}

function check(room, api) {
  const g = room.g;
  if (g.phase !== 'drawing') return;
  if (!api.player(g.drawer)?.connected) return endTurn(room, api);
  const guessers = api.active().filter(p => p.id !== g.drawer);
  if (guessers.length && guessers.every(p => g.guessed.some(x => x.id === p.id))) endTurn(room, api);
}

module.exports = {
  mainMs: DRAW_MS,
  id: 'draw',
  name: 'תצייר את זה',
  emoji: '🎨',
  desc: 'אחד מצייר בטלפון, כולם מנחשים מהמסך',
  minPlayers: 3,
  rounds: { min: 1, max: 3, def: 1, label: 'סבבים (בכל סבב כל אחד מצייר פעם אחת)' },

  stop(room) { if (room.g) clearHints(room.g); },

  start(room, api, opts) {
    const ids = shuffle(api.active().map(p => p.id));
    const order = Array.from({ length: opts.rounds }, () => ids).flat();
    room.g = { phase: null, turn: 0, order, deck: api.deck(WORDS), strokes: [], guessed: [], feed: [], revealed: new Set(), hintTimers: [] };
    nextTurn(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (g.phase !== 'drawing') return { ok: false };

    if (type === 'draw') {
      if (player.id !== g.drawer) return { ok: false };
      const seg = payload.seg || {};
      const pts = Array.isArray(seg.pts) ? seg.pts.slice(0, 200)
        .filter(p => Array.isArray(p) && p.length === 2)
        .map(([x, y]) => [Math.min(1, Math.max(0, +x || 0)), Math.min(1, Math.max(0, +y || 0))]) : [];
      if (!pts.length) return { ok: true };
      const id = String(seg.id || '').slice(0, 20);
      const color = /^#[0-9a-f]{6}$/i.test(seg.c) ? seg.c : '#1b1035';
      // 🪣 מילוי: נקודה אחת, וכל מסך ממלא את האזור בעצמו
      if (seg.f) {
        if (g.strokes.length >= MAX_STROKES) return { ok: false };
        const stroke = { id, c: color, f: 1, p: [pts[0]] };
        g.strokes.push(stroke);
        api.emit('draw:seg', { id, c: color, f: 1, pts: [pts[0]] }, player.id);
        return { ok: true };
      }
      let stroke = g.strokes.find(s => s.id === id);
      if (!stroke) {
        if (g.strokes.length >= MAX_STROKES) return { ok: false };
        stroke = { id, c: color, w: Math.min(0.09, Math.max(0.004, +seg.w || 0.012)), p: [] };
        g.strokes.push(stroke);
      }
      if (stroke.f) return { ok: false };
      if (stroke.p.length + pts.length > MAX_POINTS) return { ok: false };
      stroke.p.push(...pts);
      api.emit('draw:seg', { id, c: stroke.c, w: stroke.w, pts }, player.id);
      return { ok: true };
    }

    if (type === 'undo') {
      if (player.id !== g.drawer) return { ok: false };
      g.strokes.pop();
      api.emit('draw:undo', {}, player.id);
      return { ok: true };
    }

    if (type === 'clear') {
      if (player.id !== g.drawer) return { ok: false };
      g.strokes = [];
      api.emit('draw:clear', {}, player.id);
      return { ok: true };
    }

    if (type === 'guess') {
      if (player.id === g.drawer) return { ok: false };
      if (g.guessed.some(x => x.id === player.id)) return { ok: false, error: 'כבר ניחשת 😎' };
      const text = String(payload.text || '').trim().slice(0, 40);
      if (!text) return { ok: false };
      if (same(text, g.word)) {
        const m = mult(g);
        const pts = api.speed(GUESS_POINTS * m, g.phaseAt, DRAW_MS);
        g.guessed.push({ id: player.id, pts });
        api.addScore(player.id, pts);
        api.addScore(g.drawer, DRAWER_POINTS * m);
        api.broadcast();
        check(room, api);
        return { ok: true, correct: true };
      }
      g.feed = [...g.feed, { name: player.name, text }].slice(-6);
      api.broadcast();
      return { ok: false, error: `"${text}"? לא… נסו שוב` };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const v = {
      phase: g.phase, round: g.turn, totalRounds: g.order.length, multiplier: mult(g),
      drawerId: g.drawer, drawerName: room.players.get(g.drawer)?.name,
      strokes: g.strokes, feed: g.feed,
      guessed: g.guessed.map(x => ({ name: room.players.get(x.id)?.name, pts: x.pts })),
      done: g.guessed.map(x => x.id),
      hint: g.word ? hint(g) : '',
    };
    if (g.phase === 'reveal') {
      v.word = g.word;
      v.drawerGain = g.guessed.length * DRAWER_POINTS * mult(g);
    }
    if (player) {
      v.isDrawer = player.id === g.drawer;
      if (v.isDrawer) v.word = g.word;
      v.myGuessed = g.guessed.some(x => x.id === player.id);
      if (g.phase === 'reveal') {
        v.myGain = v.isDrawer ? v.drawerGain : (g.guessed.find(x => x.id === player.id)?.pts || 0);
      }
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
