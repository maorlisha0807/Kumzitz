// חארטה – כולם ממציאים תשובה מזויפת למשפט אמיתי, ואז מנסים לנחש מה האמת
const { shuffle, normalize } = require('../lib/util');
const QUESTIONS = require('../data/charta.json');
const SPICY = require('../data/charta_spicy.json'); // מצב 🌶️ 18+

const WRITE_MS = 60_000;
const CHOOSE_MS = 30_000;
const REVEAL_MS = 15_000;
const SCORES_MS = 7_000;
const MIN_OPTIONS = 4;
const POINTS_TRUTH = 1000;
const POINTS_FOOL = 500;
const MAX_LIE_LEN = 40;

const mult = g => (g.round === g.total ? 2 : 1); // סיבוב אחרון – ניקוד כפול

function isTruth(q, text) {
  const n = normalize(text);
  return [q.answer, ...(q.accept || [])].some(a => normalize(a) === n);
}

function nextRound(room, api) {
  const g = room.g;
  api.release();
  g.round++;
  if (g.round > g.total || !g.deck.length) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  g.question = g.deck.pop();
  g.lies = new Map();
  g.choices = new Map();
  g.choiceAt = new Map();
  g.options = [];
  g.gains = new Map();
  g.phase = 'writing';
  api.timer(WRITE_MS, () => toChoosing(room, api));
  api.broadcast();
}

function toChoosing(room, api) {
  const g = room.g;
  const opts = [...g.lies].map(([pid, text]) => ({ text, authors: [pid], isTruth: false, isHouse: false }));
  opts.push({ text: g.question.answer, authors: [], isTruth: true, isHouse: false });

  // משלימים בשקרים "של הבית" כשאין מספיק תשובות
  const taken = new Set(opts.map(o => normalize(o.text)));
  for (const d of shuffle(g.question.decoys || [])) {
    if (opts.length >= MIN_OPTIONS) break;
    if (taken.has(normalize(d))) continue;
    opts.push({ text: d, authors: [], isTruth: false, isHouse: true });
    taken.add(normalize(d));
  }
  g.options = shuffle(opts).map((o, i) => ({ ...o, id: 'o' + i }));
  g.phase = 'choosing';
  g.chooseAt = Date.now();
  api.timer(CHOOSE_MS, () => toReveal(room, api));
  api.broadcast();
}

function toReveal(room, api) {
  const g = room.g;
  const m = mult(g);
  const gains = new Map();
  const add = (pid, n) => gains.set(pid, (gains.get(pid) || 0) + n);

  const data = g.options.map(o => ({
    text: o.text, isTruth: o.isTruth, isHouse: o.isHouse,
    authors: o.authors.map(api.name).filter(Boolean), choosers: [], pts: [], points: 0,
  }));
  for (const [pid, oid] of g.choices) {
    const idx = g.options.findIndex(o => o.id === oid);
    if (idx < 0) continue;
    const o = g.options[idx];
    data[idx].choosers.push(api.name(pid));
    if (o.isTruth) {
      // מי שמזהה את האמת מהר יותר – מקבל יותר
      const pts = api.speed(POINTS_TRUTH * m, g.chooseAt, CHOOSE_MS, g.choiceAt.get(pid));
      add(pid, pts);
      data[idx].pts.push(pts);
      data[idx].points = Math.max(data[idx].points, pts);
    }
    else { for (const a of o.authors) add(a, POINTS_FOOL * m); data[idx].points += POINTS_FOOL * m; }
  }
  for (const [pid, n] of gains) api.addScore(pid, n);

  g.reveal = [...data.filter(d => !d.isTruth && d.choosers.length), ...data.filter(d => d.isTruth)];
  const bestLie = data.filter(d => !d.isTruth && !d.isHouse && d.authors.length).sort((a, b) => b.choosers.length - a.choosers.length)[0];
  if (bestLie && bestLie.choosers.length >= 2) api.highlight(`השקר "${bestLie.text}" של ${bestLie.authors.join(' ו')} עבד על ${bestLie.choosers.length} שחקנים`, bestLie.choosers.length * 1.2);
  g.gains = gains;
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => {
    g.phase = 'scores';
    api.timer(SCORES_MS, () => nextRound(room, api));
    api.broadcast();
  });
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  const active = api.active();
  if (!active.length) return;
  if (g.phase === 'writing' && active.every(p => g.lies.has(p.id))) toChoosing(room, api);
  else if (g.phase === 'choosing' && active.every(p => g.choices.has(p.id))) toReveal(room, api);
}

module.exports = {
  mainMs: WRITE_MS,
  id: 'charta',
  name: 'חארטה',
  emoji: '🤥',
  desc: 'ממציאים תשובות מזויפות ומנסים לנחש מה האמת',
  minPlayers: 2,
  rounds: { min: 3, max: 10, def: 5, label: 'סיבובים' },
  spicy: true,

  start(room, api, opts) {
    room.g = { phase: null, round: 0, total: opts.rounds, choiceAt: new Map(), deck: api.deck(opts.spicy ? SPICY : QUESTIONS), lies: new Map(), choices: new Map(), options: [], gains: new Map() };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'lie') {
      if (g.phase !== 'writing') return { ok: false };
      if (g.lies.has(player.id)) return { ok: false, error: 'כבר שלחת' };
      const lie = String(payload.text || '').trim().slice(0, MAX_LIE_LEN);
      if (!lie) return { ok: false, error: 'תכתוב משהו 🙂' };
      if (isTruth(g.question, lie)) return { ok: false, error: 'וואו, זאת התשובה האמיתית! תמציא שקר אחר 😉' };
      if ([...g.lies.values()].some(l => normalize(l) === normalize(lie))) {
        return { ok: false, error: 'מישהו כבר כתב את זה. נסה משהו אחר' };
      }
      g.lies.set(player.id, lie);
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'choose') {
      if (g.phase !== 'choosing') return { ok: false };
      if (g.choices.has(player.id)) return { ok: false, error: 'כבר בחרת' };
      const opt = g.options.find(o => o.id === payload.optionId);
      if (!opt) return { ok: false };
      if (opt.authors.includes(player.id)) return { ok: false, error: 'אי אפשר לבחור בשקר של עצמך' };
      g.choices.set(player.id, opt.id);
      g.choiceAt.set(player.id, Date.now());
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const v = { phase: g.phase, round: g.round, totalRounds: g.total, multiplier: mult(g), done: [] };
    if (g.phase === 'writing') v.done = [...g.lies.keys()];
    if (g.phase === 'choosing') v.done = [...g.choices.keys()];
    if (['writing', 'choosing', 'reveal'].includes(g.phase)) v.question = g.question.text;
    if (g.phase === 'choosing') v.options = g.options.map(o => ({ id: o.id, text: o.text }));
    if (g.phase === 'reveal') { v.reveal = g.reveal; v.fact = g.question.fact || null; }
    if (player) {
      v.myLie = g.lies.get(player.id) || null;
      v.myChoice = g.choices.get(player.id) || null;
      if (g.phase === 'choosing') v.myOptionId = g.options.find(o => o.authors.includes(player.id))?.id || null;
      if (g.phase === 'reveal') v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
