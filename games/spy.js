// המרגל – כולם יודעים איפה הם נמצאים, חוץ מהמרגל. שואלים שאלות ומצביעים מי המרגל
const { shuffle } = require('../lib/util');
const LOCATIONS = require('../data/spy.json');
const SPICY = require('../data/spy_spicy.json'); // מצב 🌶️ 18+

const DISCUSS_MS = 240_000;
const VOTE_MS = 40_000;
const SPYGUESS_MS = 30_000;
const REVEAL_MS = 12_000;
const SCORES_MS = 7_000;
const P_CATCH = 300;        // לכל מי שאינו מרגל, כשהמרגל נתפס או טעה
const P_SPY_ESCAPE = 800;   // למרגל שלא נתפס / ניחש נכון
const P_SPY_LAST = 400;     // למרגל שנתפס אבל ניחש את המקום

function nextRound(room, api) {
  const g = room.g;
  g.round++;
  if (g.round > g.total) {
    api.clearTimer();
    g.phase = 'end';
    return api.broadcast();
  }
  if (!g.deck.length) g.deck = api.deck(g.src);
  const active = api.active().map(p => p.id);
  // מרגל אחר בכל סיבוב, כשאפשר
  const fresh = active.filter(id => !g.pastSpies.includes(id));
  const pool = fresh.length ? fresh : active;
  g.spy = pool[Math.floor(Math.random() * pool.length)];
  g.pastSpies.push(g.spy);
  g.location = g.deck.pop();
  g.firstAsker = active[Math.floor(Math.random() * active.length)];
  g.ready = new Set();
  g.votes = new Map();
  g.gains = new Map();
  g.result = null;
  g.tally = [];
  g.accused = [];
  g.phase = 'discuss';
  api.timer(DISCUSS_MS, () => toVoting(room, api));
  api.broadcast();
}

function gain(api, g, id, n) {
  api.addScore(id, n);
  g.gains.set(id, (g.gains.get(id) || 0) + n);
}

function everyoneButSpy(api, g, n) {
  for (const p of api.active()) if (p.id !== g.spy) gain(api, g, p.id, n);
}

function toVoting(room, api) {
  const g = room.g;
  g.phase = 'voting';
  g.phaseAt = Date.now();
  g.voteAt = new Map();
  api.timer(VOTE_MS, () => resolveVote(room, api));
  api.broadcast();
}

function resolveVote(room, api) {
  const g = room.g;
  const counts = new Map();
  for (const t of g.votes.values()) counts.set(t, (counts.get(t) || 0) + 1);
  const max = Math.max(0, ...counts.values());
  const top = [...counts].filter(([, c]) => c === max && max > 0).map(([id]) => id);
  g.tally = [...counts].map(([id, c]) => ({ name: api.name(id) || '?', count: c })).sort((a, b) => b.count - a.count);
  g.accused = top.map(api.name).filter(Boolean);

  if (top.length === 1 && top[0] === g.spy) {
    // מי שהצביע על המרגל מקבל נקודות – כמה שיותר מהר, יותר נקודות
    for (const [voter, target] of g.votes) {
      if (target === g.spy) gain(api, g, voter, api.speed(P_CATCH * 2, g.phaseAt, VOTE_MS, g.voteAt.get(voter)));
    }
    g.phase = 'spyguess';
    api.timer(SPYGUESS_MS, () => reveal(room, api, 'caught'));
    return api.broadcast();
  }
  gain(api, g, g.spy, P_SPY_ESCAPE);
  reveal(room, api, 'escaped');
}

function reveal(room, api, outcome, spyGuess = null) {
  const g = room.g;
  g.result = {
    outcome, spyGuess,
    spyName: api.name(g.spy) || '?',
    location: g.location,
    tally: g.tally || [],
    accused: g.accused || [],
  };
  if (outcome === 'spy-guessed' || outcome === 'caught-guessed') api.highlight(`המרגל/ת ${g.result.spyName} ניחש/ה שהמקום הוא "${g.location}" וניצח/ה את כולם 🕵️`, 2);
  else if (!outcome.startsWith('caught')) api.highlight(`המרגל/ת ${g.result.spyName} ברח/ה בלי שאף אחד שם לב 🕵️`, 1.6);
  g.phase = 'reveal';
  api.timer(REVEAL_MS, () => {
    if (g.round < g.total) {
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
  if (['discuss', 'voting', 'spyguess'].includes(g.phase) && !api.player(g.spy)?.connected) {
    return reveal(room, api, 'spy-left');
  }
  if (g.phase === 'discuss' && g.ready.size > active.length / 2) toVoting(room, api);
  else if (g.phase === 'voting' && active.every(p => g.votes.has(p.id))) resolveVote(room, api);
}

module.exports = {
  mainMs: DISCUSS_MS,
  id: 'spy',
  name: 'המרגל',
  emoji: '🕵️',
  desc: 'כולם יודעים איפה הם, חוץ מהמרגל. מי לא יודע על מה מדברים?',
  minPlayers: 3,
  rounds: { min: 1, max: 6, def: 3, label: 'סיבובים' },
  spicy: true,

  start(room, api, opts) {
    const src = opts.spicy ? SPICY : LOCATIONS;
    room.g = { phase: null, round: 0, total: opts.rounds, src, deck: api.deck(src), pastSpies: [], ready: new Set(), votes: new Map(), gains: new Map() };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'ready') {
      if (g.phase !== 'discuss') return { ok: false };
      g.ready.add(player.id);
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'vote') {
      if (g.phase !== 'voting') return { ok: false };
      if (g.votes.has(player.id)) return { ok: false, error: 'כבר הצבעת' };
      if (payload.target === player.id) return { ok: false, error: 'אי אפשר להצביע לעצמך' };
      if (!room.players.has(payload.target)) return { ok: false };
      g.votes.set(player.id, payload.target);
      g.voteAt.set(player.id, Date.now());
      api.broadcast();
      check(room, api);
      return { ok: true };
    }
    if (type === 'spyguess') {
      if (player.id !== g.spy || !['discuss', 'spyguess'].includes(g.phase)) return { ok: false };
      const guess = String(payload.location || '');
      if (!g.src.includes(guess)) return { ok: false };
      const correct = guess === g.location;
      if (g.phase === 'discuss') {
        if (correct) gain(api, g, g.spy, P_SPY_ESCAPE);
        else everyoneButSpy(api, g, P_CATCH);
        reveal(room, api, correct ? 'spy-guessed' : 'spy-wrong', guess);
      } else {
        if (correct) gain(api, g, g.spy, P_SPY_LAST);
        reveal(room, api, correct ? 'caught-guessed' : 'caught', guess);
      }
      return { ok: true };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const v = {
      phase: g.phase, round: g.round, totalRounds: g.total, multiplier: 1,
      locations: [...g.src].sort((a, b) => a.localeCompare(b, 'he')),
      firstAsker: api_name(room, g.firstAsker),
      spyName: g.phase === 'spyguess' ? api_name(room, g.spy) : undefined,
      done: g.phase === 'discuss' ? [...g.ready] : g.phase === 'voting' ? [...g.votes.keys()] : [],
    };
    if (g.phase === 'reveal') v.result = g.result;
    if (player) {
      v.isSpy = player.id === g.spy;
      if (!v.isSpy) v.location = g.location;
      v.ready = g.ready.has(player.id);
      v.myVote = g.votes.get(player.id) || null;
      v.candidates = [...room.players.values()].filter(p => p.id !== player.id && p.connected).map(p => ({ id: p.id, name: p.name }));
      if (g.phase === 'reveal') v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};

function api_name(room, id) { return room.players.get(id)?.name; }
