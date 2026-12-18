// חארטה על החברים – כל אחד עונה בטלפון על שאלות על עצמו.
// אחר כך, בכל סיבוב, כולם ממציאים תשובה מזויפת בשם אחד החברים, ומנסים לנחש מה הוא באמת ענה.
const { shuffle, normalize } = require('../lib/util');
const QUESTIONS = require('../data/friends.json');
const SPICY = require('../data/friends_spicy.json'); // מצב 🌶️ 18+

const ANSWER_MS = 75_000;  // עונים על השאלות על עצמנו
const LIE_MS = 45_000;
const CHOOSE_MS = 25_000;
const REVEAL_MS = 11_000;
const SCORES_MS = 6_000;
const POINTS_TRUTH = 600;
const POINTS_FOOL = 400;
const POINTS_KNOWN = 150;   // לבעל השאלה, על כל מי שזיהה אותו
const PER_PLAYER = 2;
const MAX_LEN = 40;

const mult = g => (g.round === g.total ? 2 : 1);
const same = (a, b) => normalize(a) === normalize(b);

function toQueue(room, api) {
  const g = room.g;
  // תור השאלות: מערבבים, ומשתדלים שאותו שחקן לא יופיע פעמיים ברצף
  const byPlayer = new Map();
  for (const t of g.truths) {
    if (!byPlayer.has(t.pid)) byPlayer.set(t.pid, []);
    byPlayer.get(t.pid).push(t);
  }
  const lists = shuffle([...byPlayer.values()].map(shuffle));
  const q = [];
  while (lists.some(l => l.length)) for (const l of lists) if (l.length) q.push(l.pop());
  g.queue = q;
  g.total = Math.min(g.wanted, q.length);
  if (!g.total) { g.phase = 'end'; api.clearTimer(); return api.broadcast(); }
  nextRound(room, api);
}

function nextRound(room, api) {
  const g = room.g;
  api.release();
  g.round++;
  if (g.round > g.total) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  g.cur = g.queue[g.round - 1];
  g.lies = new Map();
  g.choices = new Map();
  g.choiceAt = new Map();
  g.options = [];
  g.gains = new Map();
  g.phase = 'lie';
  api.timer(LIE_MS, () => toChoosing(room, api));
  api.broadcast();
}

const others = (g, api) => api.active().filter(p => p.id !== g.cur.pid);

function toChoosing(room, api) {
  const g = room.g;
  const opts = [{ id: 't', text: g.cur.text, isTruth: true, authors: [] }];
  let i = 0;
  for (const [pid, text] of g.lies) opts.push({ id: 'l' + (i++), text, isTruth: false, authors: [pid] });
  g.options = shuffle(opts);
  if (opts.length < 2 || !others(g, api).length) return toReveal(room, api);
  g.phase = 'choosing';
  g.chooseAt = Date.now();
  api.timer(CHOOSE_MS, () => toReveal(room, api));
  api.broadcast();
}

function toReveal(room, api) {
  const g = room.g;
  const m = mult(g);
  const add = (pid, n) => { g.gains.set(pid, (g.gains.get(pid) || 0) + n); api.addScore(pid, n); };
  const data = g.options.map(o => ({ text: o.text, isTruth: o.isTruth, authors: o.authors.map(api.name).filter(Boolean), choosers: [], pts: [], points: 0 }));
  for (const [pid, oid] of g.choices) {
    const idx = g.options.findIndex(o => o.id === oid);
    if (idx < 0) continue;
    const o = g.options[idx];
    data[idx].choosers.push(api.name(pid));
    if (o.isTruth) {
      const pts = api.speed(POINTS_TRUTH * m, g.chooseAt, CHOOSE_MS, g.choiceAt.get(pid));
      add(pid, pts);
      data[idx].pts.push(pts);
      add(g.cur.pid, POINTS_KNOWN * m);
    } else {
      for (const a of o.authors) add(a, POINTS_FOOL * m);
      data[idx].points += POINTS_FOOL * m;
    }
  }
  g.reveal = [...data.filter(d => !d.isTruth && d.choosers.length), ...data.filter(d => d.isTruth)];
  const best = data.filter(d => !d.isTruth).sort((a, b) => b.choosers.length - a.choosers.length)[0];
  if (best && best.choosers.length >= 2) {
    api.highlight(`${g.cur.q.replace('___', `"${best.text}"`)} – השקר של ${best.authors.join(' ו')} על ${api.name(g.cur.pid)} עבד על ${best.choosers.length}`, best.choosers.length * 1.3);
  }
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => {
    if (g.round % 3 === 0 && g.round < g.total) {
      g.phase = 'scores';
      api.timer(SCORES_MS, () => nextRound(room, api));
      api.broadcast();
    } else nextRound(room, api);
  });
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  const active = api.active();
  if (!active.length) return;
  if (g.phase === 'answer' && active.every(p => (g.mine.get(p.id) || []).every(x => x.answer != null))) return toQueue(room, api);
  if (g.phase === 'lie') {
    if (!api.player(g.cur.pid)) return toChoosing(room, api);
    if (others(g, api).every(p => g.lies.has(p.id))) toChoosing(room, api);
  }
  if (g.phase === 'choosing' && others(g, api).every(p => g.choices.has(p.id))) toReveal(room, api);
}

module.exports = {
  mainMs: LIE_MS,
  id: 'friends',
  name: 'חארטה על החברים',
  emoji: '🙊',
  desc: 'עונים על שאלות על עצמכם, ומנסים לבלבל את כולם עם תשובות מזויפות',
  minPlayers: 3,
  rounds: { min: 3, max: 16, def: 8, label: 'שאלות' },
  spicy: true,

  start(room, api, opts) {
    const deck = api.deck(opts.spicy ? SPICY : QUESTIONS);
    const mine = new Map();
    for (const p of api.active()) {
      const qs = [];
      for (let k = 0; k < PER_PLAYER && deck.length; k++) qs.push({ q: deck.pop(), answer: null });
      mine.set(p.id, qs);
    }
    room.g = { phase: 'answer', round: 0, wanted: opts.rounds, total: opts.rounds, mine, truths: [], queue: [], lies: new Map(), choices: new Map(), options: [], gains: new Map() };
    api.timer(ANSWER_MS, () => toQueue(room, api));
    api.broadcast();
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'truth' && g.phase === 'answer') {
      const list = g.mine.get(player.id);
      const item = list?.[Number(payload.qi)];
      if (!item) return { ok: false };
      const text = String(payload.text || '').trim().replace(/\s+/g, ' ').slice(0, MAX_LEN);
      if (!text) return { ok: false, error: 'תכתבו משהו 🙂' };
      item.answer = text;
      g.truths = g.truths.filter(t => !(t.pid === player.id && t.q === item.q));
      g.truths.push({ pid: player.id, q: item.q, text });
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'lie' && g.phase === 'lie') {
      if (player.id === g.cur.pid) return { ok: false, error: 'זאת השאלה שלך 🤫' };
      if (g.lies.has(player.id)) return { ok: false, error: 'כבר שלחת' };
      const text = String(payload.text || '').trim().replace(/\s+/g, ' ').slice(0, MAX_LEN);
      if (!text) return { ok: false, error: 'תכתבו משהו 🙂' };
      if (same(text, g.cur.text)) return { ok: false, error: 'וואו, זה בדיוק מה שהוא/היא ענו! תמציאו משהו אחר 😉' };
      if ([...g.lies.values()].some(l => same(l, text))) return { ok: false, error: 'מישהו כבר כתב את זה. נסו משהו אחר' };
      g.lies.set(player.id, text);
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'choose' && g.phase === 'choosing') {
      if (player.id === g.cur.pid) return { ok: false };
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
    if (g.phase === 'answer') {
      v.done = [...g.mine].filter(([, qs]) => qs.every(x => x.answer != null)).map(([id]) => id);
      if (player) v.myQs = (g.mine.get(player.id) || []).map((x, qi) => ({ qi, text: x.q, answer: x.answer }));
    }
    if (['lie', 'choosing', 'reveal'].includes(g.phase) && g.cur) {
      const subj = room.players.get(g.cur.pid);
      v.question = g.cur.q;
      v.subject = { id: g.cur.pid, name: subj?.name || '?', avatar: subj?.avatar || null };
    }
    if (g.phase === 'lie') v.done = [...g.lies.keys()];
    if (g.phase === 'choosing') { v.done = [...g.choices.keys()]; v.options = g.options.map(o => ({ id: o.id, text: o.text })); }
    if (g.phase === 'reveal') v.reveal = g.reveal;
    if (player) {
      v.isSubject = g.cur?.pid === player.id;
      v.myLie = g.lies.get(player.id) || null;
      v.myChoice = g.choices.get(player.id) || null;
      if (g.phase === 'choosing') v.myOptionId = g.options.find(o => o.authors.includes(player.id))?.id || null;
      if (g.phase === 'reveal') v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
