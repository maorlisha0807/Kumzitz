// פאנץ' – כל שאלה מגיעה לשני שחקנים, שניהם עונים, וכל השאר מצביעים מי יותר מצחיק
const { shuffle, mixCustom } = require('../lib/util');
const PROMPTS = require('../data/punch.json');
const SPICY = require('../data/punch_spicy.json'); // מצב 🌶️ 18+

const WRITE_MS = 120_000; // שתי דקות לענות
const VOTE_MS = 20_000;
const RESULT_MS = 7_000;
const SCORES_MS = 7_000;
const POINTS_PER_VOTE = 100;
const PUNCH_BONUS = 250; // כל המצביעים בחרו באותה תשובה
const MAX_LEN = 60;

const mult = g => (g.round === g.total ? 2 : 1);

function drawPrompt(g, api) {
  if (!g.deck.length) g.deck = api.deck(g.src);
  return g.deck.pop();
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
  // כל שחקן מקבל שתי שאלות, וכל שאלה מגיעה בדיוק לשני שחקנים (סידור מעגלי)
  const ids = shuffle(api.active().map(p => p.id));
  const n = ids.length;
  g.matchups = ids.map((id, i) => ({
    prompt: drawPrompt(g, api), a: id, b: ids[(i + 1) % n], ansA: null, ansB: null, votes: new Map(),
  }));
  // מי שכתב שאלה לא עונה עליה בעצמו (מחליפים עם התמודדות אחרת)
  for (const mu of g.matchups) {
    const au = g.authors.get(mu.prompt)?.by;
    if (!au || (au !== mu.a && au !== mu.b)) continue;
    const other = g.matchups.find(o => o !== mu && o.a !== au && o.b !== au
      && ![o.a, o.b].includes(g.authors.get(o.prompt)?.by ?? '-') );
    if (other) [mu.prompt, other.prompt] = [other.prompt, mu.prompt];
  }
  g.m = -1;
  g.result = null;
  g.phase = 'writing';
  api.timer(WRITE_MS, () => startVoting(room, api, 0));
  api.broadcast();
}

const todo = (g, pid) => g.matchups
  .map((mu, mi) => ({ mu, mi }))
  .filter(({ mu }) => (mu.a === pid && mu.ansA == null) || (mu.b === pid && mu.ansB == null));

const voters = (g, api) => {
  const mu = g.matchups[g.m];
  return api.active().filter(p => p.id !== mu.a && p.id !== mu.b);
};

function startVoting(room, api, index) {
  const g = room.g;
  // מדלגים על התמודדויות שאף אחד לא ענה בהן
  while (index < g.matchups.length && g.matchups[index].ansA == null && g.matchups[index].ansB == null) index++;
  if (index >= g.matchups.length) return toScores(room, api);
  g.m = index;
  const mu = g.matchups[index];
  // אם רק צד אחד ענה, או שאין מצביעים – ישר לתוצאה
  if (mu.ansA == null || mu.ansB == null || !voters(g, api).length) return toResult(room, api);
  g.phase = 'voting';
  api.timer(VOTE_MS, () => toResult(room, api));
  api.broadcast();
}

function toResult(room, api) {
  const g = room.g;
  const mu = g.matchups[g.m];
  const m = mult(g);
  const votesA = [...mu.votes].filter(([, s]) => s === 'a').map(([id]) => api.name(id)).filter(Boolean);
  const votesB = [...mu.votes].filter(([, s]) => s === 'b').map(([id]) => api.name(id)).filter(Boolean);
  let ptsA = votesA.length * POINTS_PER_VOTE * m;
  let ptsB = votesB.length * POINTS_PER_VOTE * m;
  let punch = null, forfeit = false;
  // רק צד אחד ענה: הוא מקבל ניקוד מלא, כאילו כולם הצביעו לו (וגם בונוס פאנץ')
  const full = Math.max(1, voters(g, api).length) * POINTS_PER_VOTE * m + PUNCH_BONUS * m;
  if (mu.ansA != null && mu.ansB == null) { punch = 'a'; ptsA = full; forfeit = true; }
  else if (mu.ansB != null && mu.ansA == null) { punch = 'b'; ptsB = full; forfeit = true; }
  else if (votesA.length && !votesB.length) { punch = 'a'; ptsA += PUNCH_BONUS * m; }
  else if (votesB.length && !votesA.length) { punch = 'b'; ptsB += PUNCH_BONUS * m; }
  api.addScore(mu.a, ptsA);
  api.addScore(mu.b, ptsB);
  g.result = { votesA, votesB, ptsA, ptsB, punch, forfeit, nameA: api.name(mu.a), nameB: api.name(mu.b) };
  const best = votesA.length >= votesB.length ? ['a', votesA.length] : ['b', votesB.length];
  if (best[1] > 0) {
    const ans = best[0] === 'a' ? mu.ansA : mu.ansB, who = best[0] === 'a' ? g.result.nameA : g.result.nameB;
    api.highlight(`"${mu.prompt}" ← "${ans}" (${who})`, best[1] + (punch ? 2 : 0));
  }
  g.phase = 'result';
  api.timer(RESULT_MS, () => startVoting(room, api, g.m + 1));
  api.broadcast();
}

function toScores(room, api) {
  const g = room.g;
  g.phase = 'scores';
  api.timer(SCORES_MS, () => nextRound(room, api));
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  const active = api.active();
  if (!active.length) return;
  if (g.phase === 'writing' && active.every(p => !todo(g, p.id).length)) startVoting(room, api, 0);
  else if (g.phase === 'voting' && voters(g, api).every(p => g.matchups[g.m].votes.has(p.id))) toResult(room, api);
}

module.exports = {
  mainMs: WRITE_MS,
  id: 'punch',
  name: "פאנץ'",
  emoji: '🎤',
  desc: 'עונים על שאלות מצחיקות, והקהל מצביע מי יותר מצחיק',
  minPlayers: 3,
  rounds: { min: 1, max: 4, def: 2, label: 'סיבובים' },
  spicy: true,
  custom: { count: 2, title: 'כתבו שאלות מצחיקות משלכם', placeholder: 'למשל: התירוץ הכי גרוע של רון לאיחור', hint: 'אפשר על החבר\'ה, על בדיחות פנימיות, על מה שבא לכם' },

  start(room, api, opts) {
    const src = opts.pack || (opts.spicy ? SPICY : PROMPTS);
    const custom = opts.custom || [];
    const deck = api.deck(src);
    mixCustom(deck, custom.map(c => c.text), api.active().length * opts.rounds);
    room.g = { phase: null, round: 0, total: opts.rounds, src, deck, matchups: [], m: -1, result: null,
      authors: new Map(custom.map(c => [c.text, { by: c.by, name: c.name }])) };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'answer') {
      if (g.phase !== 'writing') return { ok: false };
      const mu = g.matchups[Number(payload.mi)];
      if (!mu || (mu.a !== player.id && mu.b !== player.id)) return { ok: false };
      const side = mu.a === player.id ? 'ansA' : 'ansB';
      if (mu[side] != null) return { ok: false, error: 'כבר ענית על זה' };
      const text = String(payload.text || '').trim().slice(0, MAX_LEN);
      if (!text) return { ok: false, error: 'תכתוב משהו 🙂' };
      mu[side] = text;
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'vote') {
      if (g.phase !== 'voting') return { ok: false };
      const mu = g.matchups[g.m];
      if (player.id === mu.a || player.id === mu.b) return { ok: false, error: 'אי אפשר להצביע כשאתה בהתמודדות' };
      if (mu.votes.has(player.id)) return { ok: false, error: 'כבר הצבעת' };
      if (!['a', 'b'].includes(payload.side)) return { ok: false };
      mu.votes.set(player.id, payload.side);
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const v = { phase: g.phase, round: g.round, totalRounds: g.total, multiplier: mult(g), done: [] };
    if (g.phase === 'writing') {
      v.done = [...room.players.keys()].filter(id => !todo(g, id).length);
      if (player) v.myTodo = todo(g, player.id).map(({ mu, mi }) => ({ mi, prompt: mu.prompt, by: g.authors.get(mu.prompt)?.name || null }));
    }
    if (['voting', 'result'].includes(g.phase)) {
      const mu = g.matchups[g.m];
      v.matchup = { index: g.m + 1, total: g.matchups.length, prompt: mu.prompt, a: mu.ansA, b: mu.ansB, by: g.authors.get(mu.prompt)?.name || null };
      if (g.phase === 'voting') {
        v.done = [...mu.votes.keys()];
        if (player) {
          v.inMatchup = player.id === mu.a || player.id === mu.b;
          v.myVote = mu.votes.get(player.id) || null;
        }
      }
      if (g.phase === 'result') {
        v.result = g.result;
        if (player) v.myGain = player.id === mu.a ? g.result.ptsA : player.id === mu.b ? g.result.ptsB : 0;
      }
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
