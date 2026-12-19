// המרגל – כולם יודעים איפה הם נמצאים, חוץ מהמרגל.
// בתורות, כל אחד כותב בטלפון מילה קשורה למקום, והיא מופיעה על המסך. אחר כך מצביעים מי המרגל.
// המרגל מקבל רמז כללי (למשל "אירוע"), כדי שגם אם הוא ראשון יהיה לו במה להיאחז.
const { shuffle, normalize } = require('../lib/util');
const LOCATIONS = require('../data/spy.json');
const SPICY = require('../data/spy_spicy.json'); // מצב 🌶️ 18+

const TURN_MS = 30_000;     // זמן לכתוב מילה בכל תור
const LAPS = 2;             // כמה פעמים כל אחד כותב מילה לפני ההצבעה
const VOTE_MS = 40_000;
const SPYGUESS_MS = 30_000;
const REVEAL_MS = 12_000;
const SCORES_MS = 7_000;
const P_CATCH = 300;        // לכל מי שאינו מרגל, כשהמרגל טעה בניחוש
const P_SPY_ESCAPE = 800;   // למרגל שלא נתפס / ניחש נכון
const P_SPY_LAST = 400;     // למרגל שנתפס אבל ניחש את המקום
const P_RIGHT_VOTE = 200;   // מי שהצביע נכון על המרגל, גם אם הרוב טעה
const MAX_WORD = 20;

const place = x => (x && (x.p || x)) || '';
const loose = s => normalize(s).replace(/\s/g, '').replace(/^ה(?=..)/, '');

function nextRound(room, api) {
  const g = room.g;
  api.release();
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
  g.order = shuffle(active);
  g.ti = -1;
  g.words = [];
  g.ready = new Set();
  g.votes = new Map();
  g.gains = new Map();
  g.result = null;
  g.tally = [];
  g.accused = [];
  g.phase = 'clues';
  nextTurn(room, api);
}

// התור הבא לכתוב מילה (מדלגים על מי שהתנתק)
function nextTurn(room, api) {
  const g = room.g;
  const total = g.order.length * LAPS;
  do { g.ti++; } while (g.ti < total && !api.player(g.order[g.ti % g.order.length])?.connected);
  if (g.ti >= total) return toVoting(room, api);
  g.current = g.order[g.ti % g.order.length];
  g.lap = Math.floor(g.ti / g.order.length) + 1;
  api.timer(TURN_MS, () => {
    // נגמר הזמן – ממשיכים בלי מילה
    g.words.push({ id: g.current, name: api.name(g.current) || '?', text: null, lap: g.lap });
    nextTurn(room, api);
  });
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
  g.current = null;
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
  // המרגל ברח, אבל מי שזיהה אותו נכון מקבל קצת נקודות
  for (const [voter, target] of g.votes) if (target === g.spy) gain(api, g, voter, P_RIGHT_VOTE);
  gain(api, g, g.spy, P_SPY_ESCAPE);
  reveal(room, api, 'escaped');
}

function reveal(room, api, outcome, spyGuess = null) {
  const g = room.g;
  g.current = null;
  g.result = {
    outcome, spyGuess,
    spyName: api.name(g.spy) || '?',
    location: place(g.location),
    tally: g.tally || [],
    accused: g.accused || [],
  };
  if (outcome === 'spy-guessed' || outcome === 'caught-guessed') api.highlight(`המרגל/ת ${g.result.spyName} ניחש/ה שהמקום הוא "${place(g.location)}" וניצח/ה את כולם 🕵️`, 2);
  else if (!outcome.startsWith('caught')) api.highlight(`המרגל/ת ${g.result.spyName} ברח/ה בלי שאף אחד שם לב 🕵️`, 1.6);
  const spyWords = g.words.filter(w => w.id === g.spy && w.text).map(w => `"${w.text}"`);
  if (spyWords.length && outcome.startsWith('caught')) api.highlight(`המרגל/ת ${g.result.spyName} נתפס/ה אחרי שכתב/ה ${spyWords.join(' ו')} על ${place(g.location)} 😅`, 1.2);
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
  if (['clues', 'voting', 'spyguess'].includes(g.phase) && !api.player(g.spy)?.connected) {
    return reveal(room, api, 'spy-left');
  }
  if (g.phase === 'clues') {
    if (g.ready.size > active.length / 2) return toVoting(room, api);
    if (g.current && !api.player(g.current)?.connected) return nextTurn(room, api);
  } else if (g.phase === 'voting' && active.every(p => g.votes.has(p.id))) resolveVote(room, api);
}

module.exports = {
  mainMs: TURN_MS,
  id: 'spy',
  name: 'המרגל',
  emoji: '🕵️',
  desc: 'כולם יודעים איפה הם, חוץ מהמרגל. כל אחד כותב מילה קשורה, ומי לא יודע על מה מדברים?',
  minPlayers: 3,
  rounds: { min: 1, max: 6, def: 3, label: 'סיבובים' },
  spicy: true,

  start(room, api, opts) {
    const src = opts.spicy ? SPICY : LOCATIONS;
    room.g = { phase: null, round: 0, total: opts.rounds, src, deck: api.deck(src), pastSpies: [], words: [], order: [], ready: new Set(), votes: new Map(), gains: new Map() };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'word') {
      if (g.phase !== 'clues' || player.id !== g.current) return { ok: false, error: 'זה לא התור שלך' };
      const text = String(payload.text || '').trim().replace(/\s+/g, ' ');
      if (!text) return { ok: false, error: 'צריך לכתוב מילה' };
      if (text.split(' ').length > 2) return { ok: false, error: 'מילה אחת (מקסימום שתיים) ☝️' };
      if (text.length > MAX_WORD) return { ok: false, error: 'ארוך מדי' };
      const loc = loose(place(g.location)), t = loose(text);
      if (player.id !== g.spy && (t === loc || (loc.length >= 3 && t.includes(loc)) || (t.length >= 3 && loc.includes(t)))) {
        return { ok: false, error: 'אסור לכתוב את המקום עצמו 😉' };
      }
      g.words.push({ id: player.id, name: player.name, text, lap: g.lap });
      nextTurn(room, api);
      return { ok: true };
    }
    if (type === 'ready') {
      if (g.phase !== 'clues') return { ok: false };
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
      if (player.id !== g.spy || !['clues', 'spyguess'].includes(g.phase)) return { ok: false };
      const guess = String(payload.location || '');
      if (!g.src.some(x => place(x) === guess)) return { ok: false };
      const correct = guess === place(g.location);
      if (g.phase === 'clues') {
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
    const name = id => room.players.get(id)?.name;
    const v = {
      phase: g.phase, round: g.round, totalRounds: g.total, multiplier: 1,
      locations: g.src.map(place).sort((a, b) => a.localeCompare(b, 'he')),
      words: g.words.map(w => ({ name: w.name, text: w.text, lap: w.lap })),
      current: g.current || null, currentName: name(g.current),
      lap: g.lap || 1, laps: LAPS,
      upNext: g.phase === 'clues' && g.order.length ? name(g.order[(g.ti + 1) % g.order.length]) : null,
      spyName: g.phase === 'spyguess' ? name(g.spy) : undefined,
      done: g.phase === 'clues' ? [...g.ready] : g.phase === 'voting' ? [...g.votes.keys()] : [],
    };
    if (g.phase === 'reveal') v.result = g.result;
    if (player) {
      v.isSpy = player.id === g.spy;
      if (v.isSpy) v.spyHint = g.location?.h || null;
      else v.location = place(g.location);
      v.myTurn = g.phase === 'clues' && player.id === g.current;
      v.ready = g.ready.has(player.id);
      v.myVote = g.votes.get(player.id) || null;
      v.candidates = [...room.players.values()].filter(p => p.id !== player.id && p.connected && !p.kicked).map(p => ({ id: p.id, name: p.name }));
      if (g.phase === 'reveal') v.myGain = g.gains.get(player.id) || 0;
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
