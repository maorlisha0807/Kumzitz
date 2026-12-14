// מי מאיתנו? – כולם מצביעים מי הכי סביר ש...; מי שהצביע כמו הרוב מקבל נקודות
const { shuffle } = require('../lib/util');
const PROMPTS = require('../data/mostlikely.json');

const ROUNDS = 8;
const VOTE_MS = 20_000;
const RESULT_MS = 8_000;
const SCORES_MS = 6_000;
const POINTS_MAJORITY = 300;

const mult = g => (g.round === ROUNDS ? 2 : 1);

function nextRound(room, api) {
  const g = room.g;
  g.round++;
  if (g.round > ROUNDS) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  if (!g.deck.length) g.deck = shuffle(PROMPTS);
  g.prompt = g.deck.pop();
  g.votes = new Map();
  g.result = null;
  g.phase = 'voting';
  api.timer(VOTE_MS, () => toResult(room, api));
  api.broadcast();
}

function toResult(room, api) {
  const g = room.g;
  const counts = new Map();
  for (const target of g.votes.values()) counts.set(target, (counts.get(target) || 0) + 1);
  const max = Math.max(0, ...counts.values());
  const winners = [...counts].filter(([, c]) => c === max && max > 0).map(([id]) => id);

  const gains = new Map();
  for (const [voter, target] of g.votes) {
    if (winners.includes(target)) {
      const pts = POINTS_MAJORITY * mult(g);
      gains.set(voter, pts);
      api.addScore(voter, pts);
    }
  }
  g.result = {
    winners: winners.map(api.name).filter(Boolean),
    tally: [...counts]
      .map(([id, c]) => ({
        name: api.name(id) || '?',
        count: c,
        voters: [...g.votes].filter(([, t]) => t === id).map(([v]) => api.name(v)).filter(Boolean),
      }))
      .sort((a, b) => b.count - a.count),
  };
  g.gains = gains;
  g.phase = 'result';
  api.timer(RESULT_MS, () => {
    if (g.round % 4 === 0 && g.round < ROUNDS) {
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
  if (g.phase === 'voting' && active.length && active.every(p => g.votes.has(p.id))) toResult(room, api);
}

module.exports = {
  id: 'mostlikely',
  name: 'מי מאיתנו?',
  emoji: '👉',
  desc: 'מצביעים מי מהחבר׳ה הכי סביר ש... ומרוויחים כשמנחשים את הרוב',
  minPlayers: 3,

  start(room, api) {
    room.g = { phase: null, round: 0, deck: shuffle(PROMPTS), votes: new Map(), gains: new Map(), result: null };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type !== 'vote' || g.phase !== 'voting') return { ok: false };
    if (g.votes.has(player.id)) return { ok: false, error: 'כבר הצבעת' };
    const target = room.players.get(payload.target);
    if (!target) return { ok: false };
    if (target.id === player.id) return { ok: false, error: 'אי אפשר להצביע לעצמך 😄' };
    g.votes.set(player.id, target.id);
    api.broadcast();
    check(room, api);
    return { ok: true };
  },

  view(room, player) {
    const g = room.g;
    const v = { phase: g.phase, round: g.round, totalRounds: ROUNDS, multiplier: mult(g), done: [] };
    if (['voting', 'result'].includes(g.phase)) v.prompt = g.prompt;
    if (g.phase === 'voting') {
      v.done = [...g.votes.keys()];
      if (player) {
        v.myVote = g.votes.get(player.id) || null;
        v.candidates = [...room.players.values()]
          .filter(p => p.id !== player.id && p.connected)
          .map(p => ({ id: p.id, name: p.name }));
      }
    }
    if (g.phase === 'result') {
      v.result = g.result;
      if (player) v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
