// פצצה – על המסך עולה קטגוריה, והפצצה עוברת מטלפון לטלפון.
// מי שהפצצה אצלו כותב תשובה, ו-AI בודק אם היא מתאימה לקטגוריה. לא מתאימה? הפצצה נשארת אצלו.
// אם ה-AI לא זמין (אין מפתח / לא ענה בזמן), החבר'ה פוסלים בעצמם (👎 לא נחשב).
// תשובה שכבר נאמרה פסולה. הפצצה מתפוצצת בזמן אקראי, ומי שמחזיק אותה מאבד לב.
const { shuffle, normalize } = require('../lib/util');
const ai = require('../lib/ai');
const CATEGORIES = require('../data/bomb.json');
const SPICY = require('../data/bomb_spicy.json'); // מצב 🌶️ 18+

const LIVES = 3;
const INTRO_MS = 4_500;
const FUSE_MIN = 25_000;    // הפתיל: זמן אקראי בין המינימום למקסימום (לא מוצג לשחקנים)
const FUSE_MAX = 45_000;
const REVIEW_MS = 3_500;    // כמה זמן יש לחבר'ה לפסול תשובה
const BOOM_MS = 6_500;
const SCORES_MS = 6_000;
const MAX_LEN = 30;
const P_ANSWER = 50;        // על כל תשובה שעברה
const P_SURVIVE = 150;      // לכל מי ששרד פיצוץ
const P_LAST = 400;         // למי שנשאר אחרון עם לבבות

const loose = s => normalize(s).replace(/\s/g, '').replace(/^ה(?=..)/, '');

const alive = (g, api) => g.order.filter(id => (g.lives.get(id) || 0) > 0 && api.player(id)?.connected && !api.player(id)?.kicked);

// השחקן החי הבא אחרי id (לפי הסדר הקבוע)
function nextAlive(g, api, id) {
  const live = new Set(alive(g, api));
  const i = g.order.indexOf(id);
  for (let k = 1; k <= g.order.length; k++) {
    const cand = g.order[(i + k) % g.order.length];
    if (live.has(cand)) return cand;
  }
  return null;
}

function nextRound(room, api) {
  const g = room.g;
  for (const id of api.release()) if (!g.order.includes(id)) { g.order.push(id); g.lives.set(id, LIVES); }
  for (const p of api.active()) if (!g.order.includes(p.id)) { g.order.push(p.id); g.lives.set(p.id, LIVES); }
  g.round++;
  if (g.round > g.total || alive(g, api).length <= 1) return finish(room, api);
  if (!g.deck.length) g.deck = api.deck(g.src);
  g.category = g.deck.pop();
  g.said = [];
  g.pending = null;
  g.rejected = null;
  g.victim = null;
  g.gains = new Map();
  g.phase = 'intro';
  api.timer(INTRO_MS, () => startLive(room, api));
  api.broadcast();
}

function startLive(room, api) {
  const g = room.g;
  const live = alive(g, api);
  if (live.length <= 1) return finish(room, api);
  // מתחילים אצל מי שאחרי מי שהתפוצץ בפעם הקודמת (או אקראי בסיבוב הראשון)
  g.holder = g.lastVictim && live.includes(nextAlive(g, api, g.lastVictim)) ? nextAlive(g, api, g.lastVictim) : live[Math.floor(Math.random() * live.length)];
  g.phase = 'live';
  g.passes = 0;
  const fuse = FUSE_MIN + Math.random() * (FUSE_MAX - FUSE_MIN);
  api.timer(fuse, () => explode(room, api));
  api.broadcast();
}

function accept(room, api) {
  const g = room.g, pd = g.pending;
  g.pending = null;
  g.said.push({ text: pd.text, name: api.name(pd.id) || '?' });
  api.addScore(pd.id, P_ANSWER);
  g.gains.set(pd.id, (g.gains.get(pd.id) || 0) + P_ANSWER);
  g.holder = nextAlive(g, api, pd.id) || pd.id;
  g.passes++;
  g.rejected = null;
  api.broadcast();
}

function reject(room, api, by = 'friends') {
  const g = room.g, pd = g.pending;
  g.pending = null;
  g.rejected = { text: pd.text, name: api.name(pd.id) || '?', at: Date.now(), by };
  if (by === 'ai') api.highlight(`🤖 ה-AI לא קיבל את "${pd.text}" של ${api.name(pd.id)} ב"${g.category.t}"`, 1);
  if (pd.vetoes.size >= 3) api.highlight(`${api.name(pd.id)} ניסה/תה להעביר את "${pd.text}" ב"${g.category.t}", והחבר'ה פסלו 👎`, 1.2);
  api.broadcast();
}

function explode(room, api) {
  const g = room.g;
  if (g.phase !== 'live') return;
  const victim = g.holder;
  const typing = g.pending && g.pending.id === victim ? g.pending.text : null;
  g.pending = null;
  g.victim = { id: victim, name: api.name(victim) || '?', typing };
  g.lastVictim = victim;
  g.lives.set(victim, Math.max(0, (g.lives.get(victim) || 0) - 1));
  for (const id of alive(g, api)) {
    if (id === victim) continue;
    api.addScore(id, P_SURVIVE);
    g.gains.set(id, (g.gains.get(id) || 0) + P_SURVIVE);
  }
  if (typing) api.highlight(`💣 הפצצה התפוצצה אצל ${g.victim.name} בדיוק כשניסה/תה להעביר "${typing}"`, 1.6);
  else if (g.passes >= 10) api.highlight(`💣 ${g.passes} תשובות ב"${g.category.t}", ובסוף זה התפוצץ אצל ${g.victim.name}`, 1.2);
  if (!g.lives.get(victim)) api.highlight(`💀 ${g.victim.name} נשאר/ה בלי לבבות בפצצה`, 1);
  g.phase = 'boom';
  api.timer(BOOM_MS, () => {
    if (g.round < g.total && alive(g, api).length > 1) {
      g.phase = 'scores';
      api.timer(SCORES_MS, () => nextRound(room, api));
      api.broadcast();
    } else nextRound(room, api);
  });
  api.broadcast();
}

function finish(room, api) {
  const g = room.g;
  api.clearTimer();
  const live = alive(g, api);
  if (live.length === 1 && !g.lastBonus) {
    g.lastBonus = true;
    api.addScore(live[0], P_LAST);
    api.highlight(`🏆 ${api.name(live[0])} שרד/ה את כל הפיצוצים בפצצה`, 1.4);
  }
  g.phase = 'end';
  api.broadcast();
}

function check(room, api) {
  const g = room.g;
  if (g.phase !== 'live') return;
  if (alive(g, api).length <= 1) return finish(room, api);
  // מי שמחזיק את הפצצה יצא: היא עוברת הלאה
  if (!api.player(g.holder)?.connected) {
    if (g.pending && g.pending.id === g.holder) g.pending = null;
    g.holder = nextAlive(g, api, g.holder);
    api.broadcast();
  }
}

module.exports = {
  mainMs: FUSE_MIN,
  id: 'bomb',
  name: 'פצצה',
  emoji: '💣',
  desc: 'תענו על הקטגוריה מהר ותעבירו הלאה, לפני שהפצצה מתפוצצת אצלכם. 🤖 AI בודק שהתשובה מתאימה',
  minPlayers: 3,
  rounds: { min: 2, max: 8, def: 5, label: 'פיצוצים' },
  spicy: true,

  start(room, api, opts) {
    const src = opts.spicy ? SPICY : CATEGORIES;
    const order = shuffle(api.active().map(p => p.id));
    room.g = { phase: null, round: 0, total: opts.rounds, src, deck: api.deck(src), order,
      lives: new Map(order.map(id => [id, LIVES])), said: [], gains: new Map(), pending: null };
    nextRound(room, api);
  },

  action(room, api, player, type, payload) {
    const g = room.g;
    if (type === 'answer') {
      if (g.phase !== 'live' || player.id !== g.holder) return { ok: false, error: 'הפצצה לא אצלך 😅' };
      if (g.pending) return { ok: false, error: 'מחכים שהחבר\'ה יאשרו…' };
      const text = String(payload.text || '').trim().replace(/\s+/g, ' ');
      if (!text) return { ok: false, error: 'צריך לכתוב תשובה' };
      if (text.length > MAX_LEN) return { ok: false, error: 'ארוך מדי' };
      const t = loose(text);
      if (g.said.some(s => loose(s.text) === t)) return { ok: false, error: 'כבר אמרו את זה! ❌ תחשבו על משהו אחר' };
      const token = Math.random();
      const fresh = () => g.pending && g.pending.token === token && g.phase === 'live';
      // פסילה של החבר'ה (גיבוי כשאין AI)
      const friendsReview = () => {
        g.pending.checking = false;
        g.pending.at = Date.now();
        api.after(REVIEW_MS, () => { if (fresh()) accept(room, api); });
        api.broadcast();
      };
      g.pending = { text, id: player.id, vetoes: new Set(), token, at: Date.now(), checking: ai.enabled() };
      g.rejected = null;
      if (!ai.enabled()) friendsReview();
      else {
        api.broadcast();
        ai.checkAnswer(`${g.category.e} ${g.category.t}`, text).then(ok => {
          if (!fresh()) return;
          if (ok === true) accept(room, api);
          else if (ok === false) reject(room, api, 'ai');
          else friendsReview();
        });
      }
      return { ok: true };
    }
    if (type === 'veto') {
      if (g.phase !== 'live' || !g.pending || g.pending.checking) return { ok: false };
      if (g.pending.id === player.id) return { ok: false, error: 'אי אפשר לפסול את עצמך 😄' };
      g.pending.vetoes.add(player.id);
      // רוב החבר'ה (בלי מי שכתב) פסלו → התשובה לא נחשבת
      const judges = api.active().filter(p => p.id !== g.pending.id).length;
      if (g.pending.vetoes.size > judges / 2) reject(room, api);
      else api.broadcast();
      return { ok: true };
    }
    return { ok: false };
  },

  view(room, player) {
    const g = room.g;
    const name = id => room.players.get(id)?.name;
    const v = {
      phase: g.phase, round: g.round, totalRounds: g.total, multiplier: 1,
      category: g.category || null,
      said: g.said.slice(-16),
      saidCount: g.said.length,
      holder: g.holder || null, holderName: name(g.holder),
      lives: g.order.filter(id => room.players.has(id)).map(id => ({ id, name: name(id), lives: g.lives.get(id) || 0 })),
      maxLives: LIVES,
      pending: g.pending ? { text: g.pending.text, name: name(g.pending.id), vetoes: g.pending.vetoes.size, checking: !!g.pending.checking,
        needed: Math.floor([...room.players.values()].filter(p => p.connected && p.id !== g.pending.id).length / 2) + 1 } : null,
      rejected: g.rejected && Date.now() - g.rejected.at < 4000 ? g.rejected : null,
      victim: g.victim,
    };
    if (player) {
      v.isHolder = g.phase === 'live' && player.id === g.holder;
      v.myLives = g.lives.get(player.id) ?? LIVES;
      v.out = g.order.includes(player.id) && !v.myLives;
      v.mine = g.pending && g.pending.id === player.id;
      v.myVeto = g.pending ? g.pending.vetoes.has(player.id) : false;
      if (g.phase === 'boom') { v.myGain = g.gains.get(player.id) || 0; v.isVictim = !!g.victim && g.victim.id === player.id; }
    }
    return v;
  },

  playerLeft(room, api) { check(room, api); },
};
