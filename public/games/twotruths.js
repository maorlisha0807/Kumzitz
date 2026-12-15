// שתי אמיתות ושקר – תצוגות למסך הראשי ולטלפון
GAMES_UI.twotruths = {
  host(g, c) {
    if (g.phase === 'writing') {
      return `${g.cycles > 1 ? `<div class="round-tag">סבב ${g.cycle} מתוך ${g.cycles}</div>` : ''}<div class="question pop">🤞 כתבו 3 דברים על עצמכם</div>
        <div class="muted hint">שניים אמיתיים ואחד שקר. ככה שיהיה קשה לנחש!</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    const cards = (reveal) => `<div class="tt-cards">${g.items.map((t, i) => {
      const cls = reveal ? (i === g.lieIdx ? 'lie' : 'truth') : '';
      const tag = reveal ? `<div class="tag">${i === g.lieIdx ? '🤥 השקר!' : '✅ אמת'}</div>` : `<div class="num">${i + 1}</div>`;
      const who = reveal ? `<div class="who">${(g.pickers[i] || []).length ? '👉 ' + g.pickers[i].map(c.esc).join(', ') : ''}</div>` : '';
      return `<div class="tt-card pop ${cls}" style="animation-delay:${reveal ? (i === g.lieIdx ? 1.2 : 0.2) : i * 0.12}s">${tag}<div class="txt">${c.esc(t)}</div>${who}</div>`;
    }).join('')}</div>`;
    if (g.phase === 'guessing') {
      return `<div class="round-tag">${g.round} מתוך ${g.totalRounds}</div>
        <div class="question pop">מה השקר של ${c.esc(g.authorName)}?</div>
        ${cards(false)}${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'reveal') {
      return `<div class="question">השקר של ${c.esc(g.authorName)}…</div>${cards(true)}`;
    }
    return '';
  },

  player(g, c) {
    if (g.phase === 'writing') {
      const key = ['w', g.cycle, g.submitted, c.errorMsg].join('|');
      if (g.submitted) {
        return { key, html: `<div class="center"><div class="emoji">🤫</div><div class="big">נשלח!</div><div class="muted">מחכים לשאר…</div>${c.timer}</div>` };
      }
      const row = i => `<label class="tt-row"><input type="radio" name="lie" value="${i}"><span>שקר</span></label>
        <input class="tt-in" data-i="${i}" maxlength="80" autocomplete="off" placeholder="משפט ${i + 1}">`;
      return {
        key,
        html: `<div class="center" style="gap:12px">
          <div class="big">3 דברים עליך</div>
          <div class="muted">שניים אמיתיים, אחד שקר. סמנו מי השקר.</div>
          <form id="tt" style="gap:8px">${row(0)}${row(1)}${row(2)}${c.err}<button type="submit">שלח</button></form>
          ${c.timer}</div>`,
        mount(app) {
          const form = app.querySelector('#tt');
          if (!form) return;
          // שומרים טיוטה כדי שלא תימחק אם המסך מתרענן
          const d = window._ttDraft || (window._ttDraft = { items: ['', '', ''], lie: null });
          form.querySelectorAll('.tt-in').forEach(inp => {
            inp.value = d.items[inp.dataset.i];
            inp.oninput = () => { d.items[inp.dataset.i] = inp.value; };
          });
          form.querySelectorAll('input[name=lie]').forEach(r => {
            r.checked = String(d.lie) === r.value;
            r.onchange = () => { d.lie = Number(r.value); };
          });
          form.onsubmit = e => {
            e.preventDefault();
            c.act('submit', { items: d.items, lie: d.lie });
          };
        },
      };
    }
    if (g.phase === 'guessing') {
      const key = ['g', g.round, g.myGuess, c.errorMsg].join('|');
      window._ttDraft = null;
      if (g.isAuthor) return { key, html: `<div class="center"><div class="emoji">😇</div><div class="big">אלה המשפטים שלך!</div><div class="muted">תעשה/י פרצוף פוקר…</div>${c.timer}</div>` };
      if (g.myGuess !== null) return { key, html: `<div class="center"><div class="emoji">🤞</div><div class="big">ניחשת!</div>${c.timer}</div>` };
      return { key, html: `<div class="center"><div class="big">מה השקר של ${c.esc(g.authorName)}?</div>
        <div class="list">${g.items.map((t, i) => `<button class="opt" data-act="guess" data-payload="${c.esc(JSON.stringify({ choice: i }))}">${c.esc(t)}</button>`).join('')}</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'reveal') {
      return { key: 'r' + g.round, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
        ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : ''}</div>` };
    }
    return { key: g.phase, html: '' };
  },

  sfx(prev, g, S) {
    if (g.phase === 'writing') S.fx.whoosh();
    if (g.phase === 'guessing') S.fx.swoosh();
    if (g.phase === 'reveal') { S.fx.drumroll(1.1); setTimeout(() => S.fx.boom(), 1150); }
  },
};
