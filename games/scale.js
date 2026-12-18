// על הסקאלה – שחקן אחד רואה נקודה סודית על סקאלה ונותן רמז, כולם מנחשים איפה היא
const { shuffle } = require('../lib/util');
const PAIRS = require('../data/scale.json');
const SPICY = require('../data/scale_spicy.json'); // מצב 🌶️ 18+

const CUSTOM_MS = 60_000; // סיבוב 'הסקאלה שלכם': זמן להמציא שני קצוות
const CLUE_MS = 50_000;
const GUESS_MS = 30_000;
const REVEAL_MS = 9_000;

const mult = g => (g.round === g.total ? 2 : 1);
function points(dist) {
  if (dist <= 4) return 400;
  if (dist <= 10) return 250;
  if (dist <= 18) return 100;
  return 0;
}

function nextRound(room, api) {
  const g = room.g;
  const joined = api.release();
  for (const id of joined) if (!g.order.includes(id)) g.order.push(id);
  g.round++;
  if (g.round > g.total) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  // הרומז הבא ברשימה שעדיין מחובר
  let giver = null;
  for (let i = 0; i < g.order.length && !giver; i++) {
    const id = g.order[(g.round - 1 + i) % g.order.length];
    if (api.player(id)?.connected) giver = id;
  }
  if (!giver) { g.phase = 'end'; return api.broadcast(); }
  if (!g.deck.length) g.deck = api.deck(g.src);
  g.giver = giver;
  g.target = 5 + Math.floor(Math.random() * 91);
  g.clue = null;
  g.guesses = new Map();
  g.result = null;
  // הסיבוב האחרון: הרומז ממציא סקאלה משלו
  g.custom = g.round === g.total;
  if (g.custom) {
    g.pair = null;
    g.phase = 'custom';
    api.timer(CUSTOM_MS, () => { g.pair = g.deck.pop(); g.custom = false; startClue(room, api); }); // לא הספיק – סקאלה רגילה
    return api.broadcast();
  }
  g.pair = g.deck.pop();
  startClue(room, api);
}

function startClue(room, api) {
  const g = room.g;
  g.phase = 'clue';
  api.timer(CLUE_MS, () => nextRound(room, api)); // בלי רמז – ממשיכים הלאה
  api.broadcast();
}

function toReveal(room, api) {
  const g = room.g;
  const m = mult(g);
  const list = [];
  let sum = 0;
  for (const [pid, value] of g.guesses) {
    const acc = points(Math.abs(value - g.target)) * m;
    // דיוק קובע את הבסיס, מהירות קובעת כמה ממנו מקבלים
    const pts = acc ? api.speed(acc, g.phaseAt, GUESS_MS, g.guessAt.get(pid)) : 0;
    sum += pts;
    api.addScore(pid, pts);
    list.push({ id: pid, name: api.name(pid), value, pts });
  }
  const giverGain = list.length ? Math.round(sum / list.length) : 0;
  api.addScore(g.giver, giverGain);
  g.result = { target: g.target, guesses: list.sort((a, b) => b.pts - a.pts), giverGain };
  const top = g.result.guesses[0];
  if (top && Math.abs(top.value - g.target) <= 3) api.highlight(`${top.name} פגע/ה בול על הסקאלה "${g.pair.a} ↔ ${g.pair.b}" מהרמז "${g.clue}"`, 1.5);
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => nextRound(room, api));
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  if (['custom', 'clue', 'guessing'].includes(g.phase) && !api.player(g.giver)?.connected) return nextRound(room, api);
  if (g.phase === 'guessing') {
    const guessers = api.active().filter(p => p.id !== g.giver);
    if (guessers.length && guessers.every(p => g.guesses.has(p.id))) toReveal(room, api);
  }
}

module.exports = {
  mainMs: CLUE_MS,
  id: 'scale',
  name: 'על הסקאלה',
  emoji: '📏',
  desc: 'רמז אחד, סקאלה אחת. כמה קרוב תצליחו לפגוע?',
  minPlayers: 2,

  rounds: { min: 3, max: 12, def: 6, label: 'סיבובים' },
  spicy: true,

  start(room, api, opts) {
    const order = shuffle(api.active().map(p => p.id));
    const total = opts.rounds;
    const src = opts.pack || (opts.spicy ? SPICY : PAIRS);
    room.g = { phase: null, round: 0, total, order, src, deck: api.deck(src), guesses: new Map() };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'pair') {
      if (g.phase !== 'custom' || player.id !== g.giver) return { ok: false };
      const a = String(payload.a || '').trim().slice(0, 24), b = String(payload.b || '').trim().slice(0, 24);
      if (!a || !b) return { ok: false, error: 'צריך למלא את שני הקצוות' };
      if (a === b) return { ok: false, error: 'שני הקצוות צריכים להיות שונים 😄' };
      g.pair = { a, b };
      startClue(room, api);
      return { ok: true };
    }
    if (type === 'clue') {
      if (g.phase !== 'clue' || player.id !== g.giver) return { ok: false };
      const text = String(payload.text || '').trim().slice(0, 40);
      if (!text) return { ok: false, error: 'כתבו רמז 🙂' };
      g.clue = text;
      g.phase = 'guessing';
      g.phaseAt = Date.now();
      g.guessAt = new Map();
      api.timer(GUESS_MS, () => toReveal(room, api));
      api.broadcast();
      return { ok: true };
    }
    if (type === 'guess') {
      if (g.phase !== 'guessing' || player.id === g.giver) return { ok: false };
      if (g.guesses.has(player.id)) return { ok: false, error: 'כבר ניחשת' };
      const value = Math.round(Number(payload.value));
      if (!(value >= 0 && value <= 100)) return { ok: false };
      g.guesses.set(player.id, value);
      g.guessAt.set(player.id, Date.now());
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const v = {
      phase: g.phase, round: g.round, totalRounds: g.total, multiplier: mult(g),
      pair: g.pair, giverId: g.giver, giverName: room.players.get(g.giver)?.name,
      clue: g.clue, custom: !!g.custom, done: g.phase === 'guessing' ? [...g.guesses.keys()] : [],
    };
    if (g.phase === 'reveal') v.result = g.result;
    if (player) {
      v.isGiver = player.id === g.giver;
      if (v.isGiver) v.target = g.target;
      v.myGuess = g.guesses.has(player.id) ? g.guesses.get(player.id) : null;
      if (g.phase === 'reveal') {
        v.myGain = v.isGiver ? g.result.giverGain : (g.result.guesses.find(x => x.id === player.id)?.pts || 0);
      }
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
