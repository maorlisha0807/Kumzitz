// שתי אמיתות ושקר – כל אחד כותב 3 דברים על עצמו, אחד מהם שקר, והשאר מנחשים איזה
const { shuffle } = require('../lib/util');

const WRITE_MS = 150_000;
const GUESS_MS = 25_000;
const REVEAL_MS = 8_000;
const P_GUESS = 300;   // ניחשת את השקר
const P_FOOL = 200;    // על כל מי שלא זיהה את השקר שלך
const MAX_LEN = 80;

function startWriting(room, api) {
  const g = room.g;
  g.cycle++;
  g.entries = new Map();
  g.queue = [];
  g.idx = -1;
  g.cur = null;
  g.phase = 'writing';
  api.timer(WRITE_MS, () => toGuessing(room, api));
  api.broadcast();
}

function toGuessing(room, api) {
  const g = room.g;
  g.queue = shuffle([...g.entries.keys()].filter(id => room.players.has(id)));
  g.idx = -1;
  nextGuess(room, api);
}

function nextGuess(room, api) {
  const g = room.g;
  g.idx++;
  if (g.idx >= g.queue.length) {
    if (g.cycle < g.total) return startWriting(room, api); // עוד סבב
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  const author = g.queue[g.idx];
  const e = g.entries.get(author);
  const order = shuffle([0, 1, 2]); // מערבבים כדי שהשקר לא יהיה תמיד באותו מקום
  g.cur = { author, items: order.map(i => e.items[i]), lieIdx: order.indexOf(e.lie) };
  g.guesses = new Map();
  g.guessAt = new Map();
  g.gains = new Map();
  g.phase = 'guessing';
  g.phaseAt = Date.now();
  api.timer(GUESS_MS, () => toReveal(room, api));
  api.broadcast();
}

function toReveal(room, api) {
  const g = room.g;
  const pickers = [[], [], []];
  for (const [pid, choice] of g.guesses) {
    pickers[choice].push(api.name(pid));
    if (choice === g.cur.lieIdx) {
      const pts = api.speed(P_GUESS, g.phaseAt, GUESS_MS, g.guessAt.get(pid));
      api.addScore(pid, pts);
      g.gains.set(pid, pts);
    } else {
      api.addScore(g.cur.author, P_FOOL);
      g.gains.set(g.cur.author, (g.gains.get(g.cur.author) || 0) + P_FOOL);
    }
  }
  g.pickers = pickers;
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => nextGuess(room, api));
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  const active = api.active();
  if (!active.length) return;
  if (g.phase === 'writing' && active.every(p => g.entries.has(p.id))) toGuessing(room, api);
  else if (g.phase === 'guessing') {
    const guessers = active.filter(p => p.id !== g.cur.author);
    if (guessers.every(p => g.guesses.has(p.id))) toReveal(room, api);
  }
}

module.exports = {
  id: 'twotruths',
  name: 'שתי אמיתות ושקר',
  emoji: '🤞',
  desc: 'כל אחד כותב 3 דברים על עצמו, אחד מהם שקר. תגלו איזה',
  minPlayers: 3,
  premium: true, // משחק בתשלום (קרדיט אחד)

  rounds: { min: 1, max: 3, def: 1, label: 'סבבים (בכל סבב כל אחד כותב 3 משפטים חדשים)' },

  start(room, api, opts) {
    room.g = { phase: null, cycle: 0, total: opts.rounds, entries: new Map(), queue: [], idx: -1, guesses: new Map(), guessAt: new Map(), gains: new Map() };
    startWriting(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'submit') {
      if (g.phase !== 'writing') return { ok: false };
      if (g.entries.has(player.id)) return { ok: false, error: 'כבר שלחת' };
      const items = (Array.isArray(payload.items) ? payload.items : []).slice(0, 3).map(s => String(s || '').trim().slice(0, MAX_LEN));
      if (items.length !== 3 || items.some(s => !s)) return { ok: false, error: 'צריך למלא את שלושת המשפטים' };
      const lie = Number(payload.lie);
      if (![0, 1, 2].includes(lie)) return { ok: false, error: 'סמנו איזה מהשלושה הוא השקר' };
      g.entries.set(player.id, { items, lie });
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'guess') {
      if (g.phase !== 'guessing') return { ok: false };
      if (player.id === g.cur.author) return { ok: false, error: 'אלה המשפטים שלך 😄' };
      if (g.guesses.has(player.id)) return { ok: false, error: 'כבר ניחשת' };
      const c = Number(payload.choice);
      if (![0, 1, 2].includes(c)) return { ok: false };
      g.guesses.set(player.id, c);
      g.guessAt.set(player.id, Date.now());
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const v = { phase: g.phase, round: g.idx + 1, totalRounds: g.queue.length, cycle: g.cycle, cycles: g.total, multiplier: 1, done: [] };
    if (g.phase === 'writing') v.done = [...g.entries.keys()];
    if (['guessing', 'reveal'].includes(g.phase)) {
      v.authorName = room.players.get(g.cur.author)?.name;
      v.items = g.cur.items;
      if (g.phase === 'guessing') v.done = [...g.guesses.keys()];
      if (g.phase === 'reveal') { v.lieIdx = g.cur.lieIdx; v.pickers = g.pickers; }
    }
    if (player) {
      v.submitted = g.entries.has(player.id);
      if (g.cur) {
        v.isAuthor = g.cur.author === player.id;
        v.myGuess = g.guesses.has(player.id) ? g.guesses.get(player.id) : null;
      }
      if (g.phase === 'reveal') v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
