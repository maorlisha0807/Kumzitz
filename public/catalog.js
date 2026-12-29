// קטלוג המשחקים לתפריט: צבעים, "משחק אקראי", וכרטיס משחק משותף למסך ולטלפון
window.CATALOG = {
  charta:     ['#ff7a3d', '#ff3d77'],
  punch:      ['#ffb627', '#ff6b2c'],
  mostlikely: ['#2fd6a0', '#2f80ff'],
  draw:       ['#ff5c8a', '#9b4dff'],
  spy:        ['#3b3b6d', '#d6336c'],
  scale:      ['#2f80ff', '#2fd6a0'],
  oneword:    ['#ff9f1c', '#2ec4b6'],
  bomb:       ['#ff7a3d', '#d62839'],
  friends:    ['#ff5c8a', '#9b4dff'],
  random:     ['#ffc94a', '#9b4dff'],
};

window.RANDOM_TILE = { id: 'random', name: 'משחק אקראי', emoji: '🎲', desc: 'לא מצליחים להחליט? תנו לגורל לבחור!', minPlayers: 2 };

// כל המשחקים + "אקראי" בסוף
window.tileList = games => [...games, { ...RANDOM_TILE, minPlayers: Math.min(...games.map(g => g.minPlayers)) }];

window.tileHtml = (g, count, esc, cls = '', extra = '') => {
  const [c1, c2] = CATALOG[g.id] || CATALOG.random;
  const locked = count < g.minPlayers;
  // תג פרימיום/חינם – רק כשמערכת הקרדיטים פעילה
  const badge = !window.PREMIUM_ON || g.id === 'random' ? ''
    : g.premium ? '<div class="nf-badge prem">💎 פרימיום</div>' : '<div class="nf-badge free">חינם</div>';
  return `<div class="nf-tile ${cls} ${locked ? 'locked' : ''}" style="--c1:${c1};--c2:${c2}">${badge}
    <div class="nf-em">${g.emoji}</div>
    <div class="nf-body">
      <div class="nf-name">${esc(g.name)}</div>
      <div class="nf-desc">${esc(g.desc)}</div>
      <div class="nf-meta">👥 <bdi dir="ltr">${g.minPlayers}–${g.maxPlayers || 15}</bdi>${g.spicy ? ' · 🌶️ יש גרסה ספייסי' : ''}${locked ? ` · 🔒 צריך עוד ${g.minPlayers - count}` : ''}</div>
      ${extra}
    </div>
  </div>`;
};
