// מילה אחת – שחקן אחד מנחש מילה סודית. כל השאר כותבים רמז של מילה אחת.
// רמזים זהים נמחקים! לכן כדאי לחשוב על רמז מקורי, אבל לא מוזר מדי.
const { normalize } = require('../lib/util');
const WORDS = require('../data/oneword.json');
const SPICY = require('../data/oneword_spicy.json'); // מצב 🌶️ 18+

const CLUE_MS = 45_000;
const CHECK_MS = 6_000;
const GUESS_MS = 35_000;
const REVEAL_MS = 8_000;
const SCORES_MS = 6_000;
const POINTS_GUESSER = 400;
const POINTS_CLUE = 200;
const MAX_LEN = 18;

const mult = g => (g.turn === g.total ? 2 : 1);
const word = g => g.word && (g.word.word || g.word);
// השוואה סלחנית: בלי ה' הידיעה ובלי רווחים
const loose = s => normalize(s).replace(/\s/g, '').replace(/^ה(?=..)/, '');

function nextTurn(room, api) {
  const g = room.g;
  g.turn++;
  const active = api.active();
  if (g.turn > g.total || active.length < 2) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  // המנחש מתחלף לפי הסדר, ומדלגים על מי שלא מחובר
  let guard = 0;
  do { g.gi = (g.gi + 1) % g.order.length; guard++; }
  while (!api.player(g.order[g.gi])?.connected && guard <= g.order.length);
  g.guesser = g.order[g.gi];
  if (!g.deck.length) g.deck = api.deck(g.src);
  g.word = g.deck.pop();
  g.clues = new Map();
  g.guess = null;
  g.correct = false;
  g.gains = new Map();
  g.phase = 'clue';
  g.phaseAt = Date.now();
  api.timer(CLUE_MS, () => toCheck(room, api));
  api.broadcast();
}

function toCheck(room, api) {
  const g = room.g;
  // מוחקים רמזים זהים
  const count = new Map();
  for (const c of g.clues.values()) count.set(loose(c), (count.get(loose(c)) || 0) + 1);
  g.list = [...g.clues].map(([id, text]) => ({ id, name: api.name(id) || '?', text, cancelled: count.get(loose(text)) > 1 }));
  g.list.sort((a, b) => a.cancelled - b.cancelled);
  g.phase = 'check';
  api.timer(CHECK_MS, () => toGuess(room, api));
  api.broadcast();
}

function toGuess(room, api) {
  const g = room.g;
  if (!api.player(g.guesser)?.connected) return toReveal(room, api);
  g.phase = 'guess';
  g.phaseAt = Date.now();
  api.timer(GUESS_MS, () => toReveal(room, api));
  api.broadcast();
}

function toReveal(room, api) {
  const g = room.g;
  if (g.correct) {
    const pts = api.speed(POINTS_GUESSER * mult(g), g.phaseAt, GUESS_MS, g.guessAt);
    g.gains.set(g.guesser, pts);
    api.addScore(g.guesser, pts);
    for (const c of g.list) {
      if (c.cancelled) continue;
      g.gains.set(c.id, POINTS_CLUE * mult(g));
      api.addScore(c.id, POINTS_CLUE * mult(g));
    }
    g.wins++;
    const kept = g.list.filter(c => !c.cancelled).length;
    if (kept <= 2) api.highlight(`${api.name(g.guesser)} ניחש/ה "${word(g)}" מ${kept === 1 ? 'רמז אחד בלבד' : 'שני רמזים בלבד'} 🤯`, 1.8);
  }
  const dup = g.list.filter(c => c.cancelled).length;
  if (dup >= 3) api.highlight(`${dup} שחקנים כתבו את אותו רמז למילה "${word(g)}" 🙈`, dup * 0.6);
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => {
    if (g.turn % 4 === 0 && g.turn < g.total) {
      g.phase = 'scores';
      api.timer(SCORES_MS, () => nextTurn(room, api));
      api.broadcast();
    } else nextTurn(room, api);
  });
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  const givers = api.active().filter(p => p.id !== g.guesser);
  if (g.phase === 'clue') {
    if (!api.player(g.guesser)?.connected) return toCheck(room, api);
    if (givers.length && givers.every(p => g.clues.has(p.id))) toCheck(room, api);
  }
  if (g.phase === 'guess' && !api.player(g.guesser)?.connected) toReveal(room, api);
}

module.exports = {
  id: 'oneword',
  name: 'מילה אחת',
  emoji: '☝️',
  desc: 'כולם נותנים רמז של מילה אחת למנחש. אבל רמזים זהים נמחקים!',
  minPlayers: 3,
  rounds: { min: 3, max: 16, def: 8, label: 'מילים לנחש' },
  spicy: true,
  mainMs: CLUE_MS,

  start(room, api, opts) {
    const ids = api.active().map(p => p.id).sort(() => Math.random() - 0.5);
    const src = opts.spicy ? SPICY : WORDS;
    room.g = { phase: null, turn: 0, total: opts.rounds, order: ids, gi: -1, src, deck: api.deck(src), wins: 0, list: [], gains: new Map() };
    nextTurn(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'clue' && g.phase === 'clue') {
      if (player.id === g.guesser) return { ok: false, error: 'את/ה המנחש/ת 🙈' };
      const text = String(payload.text || '').trim().replace(/\s+/g, ' ');
      if (!text) return { ok: false, error: 'צריך לכתוב רמז' };
      if (text.includes(' ')) return { ok: false, error: 'רק מילה אחת! ☝️' };
      if (text.length > MAX_LEN) return { ok: false, error: 'מילה ארוכה מדי' };
      const w = loose(g.word.word || g.word), t = loose(text);
      if (t === w || (w.length >= 3 && t.includes(w)) || (t.length >= 3 && w.includes(t))) return { ok: false, error: 'אסור לכתוב את המילה עצמה 😉' };
      g.clues.set(player.id, text);
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'guess' && g.phase === 'guess') {
      if (player.id !== g.guesser) return { ok: false };
      const text = String(payload.text || '').trim().slice(0, 40);
      const skip = !!payload.skip;
      if (!text && !skip) return { ok: false, error: 'צריך לכתוב ניחוש' };
      g.guess = skip ? null : text;
      g.guessAt = Date.now();
      const answers = [g.word.word || g.word, ...(g.word.accept || [])].map(loose);
      g.correct = !skip && answers.includes(loose(text));
      toReveal(room, api);
      return { ok: true, correct: g.correct };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const word = g.word && (g.word.word || g.word);
    const v = {
      phase: g.phase, round: g.turn, totalRounds: g.total, multiplier: mult(g), wins: g.wins,
      guesser: g.guesser, guesserName: room.players.get(g.guesser)?.name, done: [],
    };
    if (g.phase === 'clue') v.done = [...g.clues.keys()];
    // המנחש לא רואה את המילה. על המסך הראשי היא מופיעה רק בסוף התור
    if (player && player.id !== g.guesser && ['clue', 'check', 'guess'].includes(g.phase)) v.word = word;
    if (player) {
      v.isGuesser = player.id === g.guesser;
      v.myClue = g.clues?.get(player.id) || null;
    }
    // בשלב הבדיקה ובניחוש: הרמזים שנשארו גלויים, והמחוקים מוסתרים (רק כמה)
    if (['check', 'guess'].includes(g.phase)) {
      v.clues = g.list.filter(c => !c.cancelled).map(c => ({ name: c.name, text: c.text }));
      v.cancelled = g.list.filter(c => c.cancelled).length;
      // מי שכתב רמז רואה אם הוא נמחק
      if (player) { const mine = g.list.find(c => c.id === player.id); v.myCancelled = !!mine?.cancelled; }
    }
    if (g.phase === 'reveal') {
      v.word = word;
      v.all = g.list.map(c => ({ name: c.name, text: c.text, cancelled: c.cancelled }));
      v.guess = g.guess;
      v.correct = g.correct;
      if (player) v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
  stop() {},
};
