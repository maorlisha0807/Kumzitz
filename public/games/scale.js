// על הסקאלה – תצוגות למסך הראשי ולטלפון
(() => {
  // 0 = הקצה הימני (a), 100 = הקצה השמאלי (b)
  const spectrum = (pair, markers, c, cls = '') => `<div class="spectrum ${cls}">
    <span class="pole">${c.esc(pair.a)}</span>
    <div class="sbar">${markers}</div>
    <span class="pole">${c.esc(pair.b)}</span></div>`;

  const marker = (v, label, kind, delay = 0) =>
    `<div class="mk ${kind}" style="right:${v}%"><span class="pop" style="animation-delay:${delay}s">${label}</span></div>`;

  GAMES_UI.scale = {
    host(g, c) {
      const tag = `<div><span class="round-tag">סיבוב ${g.round} מתוך ${g.totalRounds} · 🎯 ${c.esc(g.giverName)} נותן/ת רמז${g.multiplier > 1 ? ' · ניקוד כפול!' : ''}</span>${g.custom ? ` <span class="round-tag double">🎨 הסקאלה של ${c.esc(g.giverName)}</span>` : ''}</div>`;
      if (g.phase === 'custom') {
        return `${tag}
          <div class="question pop" style="font-size:7vh">🎨 סיבוב מיוחד: הסקאלה שלכם!</div>
          <div class="muted hint">${c.esc(g.giverName)} ממציא/ה עכשיו סקאלה משלו/ה בטלפון…</div>
          ${spectrum({ a: '❓', b: '❓' }, '', c)}${c.timer()}`;
      }
      if (g.phase === 'clue') {
        return `${tag}${spectrum(g.pair, '', c)}
          <div class="question pop">🤔 ${c.esc(g.giverName)} חושב/ת על רמז…</div>${c.timer()}`;
      }
      if (g.phase === 'guessing') {
        return `${tag}
          <div class="question pop" style="font-size:7vh">״${c.esc(g.clue)}״</div>
          ${spectrum(g.pair, '', c)}
          <div class="muted hint">איפה זה על הסקאלה? הזיזו את הסליידר בטלפון</div>
          ${c.timer()}${c.chips(g.done)}`;
      }
      if (g.phase === 'reveal') {
        const r = g.result;
        const marks = r.guesses.map((x, i) => marker(x.value, c.esc(x.name), 'guess', 0.2 + i * 0.15)).join('')
          + marker(r.target, '🎯', 'target', 0.2 + r.guesses.length * 0.15 + 0.4);
        return `${tag}
          <div class="question" style="font-size:5vh">״${c.esc(g.clue)}״</div>
          ${spectrum(g.pair, marks, c, 'big')}
          <div class="chips">${r.guesses.map(x => `<span class="chip ${x.pts ? 'done' : ''}">${c.esc(x.name)} ${x.pts ? c.pts(x.pts) : ''}</span>`).join('')}
            <span class="chip">🎯 ${c.esc(g.giverName)} ${r.giverGain ? c.pts(r.giverGain) : ''}</span></div>`;
      }
      return '';
    },

    player(g, c) {
      if (g.phase === 'custom') {
        const key = ['custom', g.round, g.isGiver, c.errorMsg].join('|');
        if (!g.isGiver) {
          return { key, html: `<div class="center"><div class="emoji">🎨</div><div class="big">${c.esc(g.giverName)} ממציא/ה סקאלה משלו/ה…</div>${c.timer}</div>` };
        }
        return {
          key,
          html: `<div class="center" style="gap:12px">
            <div class="emoji">🎨</div>
            <div class="big">סיבוב מיוחד: הסקאלה שלך!</div>
            <div class="muted">תמציא/י שני קצוות הפוכים. אחר כך תקבל/י נקודה סודית ותיתן/י רמז</div>
            <form id="pairForm" style="gap:8px">
              <input id="poleA" maxlength="24" autocomplete="off" placeholder="קצה אחד (למשל: חתיך)">
              <div class="muted">↕</div>
              <input id="poleB" maxlength="24" autocomplete="off" placeholder="הקצה השני (למשל: מכוער)">
              ${c.err}
              <button type="submit">זאת הסקאלה! ✅</button>
            </form>${c.timer}</div>`,
          mount(app) {
            const f = app.querySelector('#pairForm');
            const d = window._pairDraft || (window._pairDraft = { a: '', b: '' });
            const A = app.querySelector('#poleA'), B = app.querySelector('#poleB');
            A.value = d.a; B.value = d.b;
            A.oninput = () => { d.a = A.value; }; B.oninput = () => { d.b = B.value; };
            if (!d.a) A.focus();
            f.onsubmit = e => { e.preventDefault(); c.act('pair', { a: A.value, b: B.value }); };
          },
        };
      }
      window._pairDraft = null;
      if (g.phase === 'clue') {
        const key = ['c', g.round, g.isGiver, c.errorMsg].join('|');
        if (!g.isGiver) {
          return { key, html: `<div class="center"><div class="emoji">🤔</div><div class="big">${c.esc(g.giverName)} חושב/ת על רמז…</div>${c.timer}</div>` };
        }
        return { key, html: `<div class="center" style="gap:14px">
          <div class="big">את/ה נותן/ת את הרמז!</div>
          <div class="muted">הנקודה הסודית מסומנת ב-🎯. תן/י רמז (מילה, שם, משהו מוכר) שנמצא בדיוק שם על הסקאלה</div>
          ${spectrum(g.pair, marker(g.target, '🎯', 'target'), c, 'phone')}
          <form data-act="clue"><input data-keep="clue${g.round}" maxlength="40" autocomplete="off" placeholder="הרמז שלך">${c.err}<button type="submit">שלח רמז</button></form>
          ${c.timer}</div>` };
      }
      if (g.phase === 'guessing') {
        const key = ['g', g.round, g.myGuess, c.errorMsg].join('|');
        if (g.isGiver) return { key, html: `<div class="center"><div class="emoji">🙏</div><div class="big">מחכים שכולם ינחשו…</div>${c.timer}</div>` };
        if (g.myGuess !== null) return { key, html: `<div class="center"><div class="emoji">📍</div><div class="big">ניחשת!</div>${c.timer}</div>` };
        return {
          key,
          html: `<div class="center" style="gap:16px">
            <div class="muted">הרמז:</div><div class="big" style="font-size:2rem">״${c.esc(g.clue)}״</div>
            <div class="spectrum phone"><span class="pole">${c.esc(g.pair.a)}</span><span class="pole">${c.esc(g.pair.b)}</span></div>
            <input type="range" id="slider" min="0" max="100" value="50" dir="rtl">
            ${c.err}<button id="sendGuess">כאן! 📍</button>${c.timer}</div>`,
          mount(app) {
            const s = app.querySelector('#slider');
            const b = app.querySelector('#sendGuess');
            if (b && s) b.onclick = () => c.act('guess', { value: Number(s.value) });
          },
        };
      }
      if (g.phase === 'reveal') {
        return { key: 'r' + g.round, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
          ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : '<div class="muted">הפעם רחוק… 😅</div>'}</div>` };
      }
      return { key: g.phase, html: '' };
    },

    sfx(prev, g, S) {
      if (g.phase === 'custom') S.fx.boom();
      if (g.phase === 'clue') S.fx.whoosh();
      if (g.phase === 'guessing') S.fx.pop();
      if (g.phase === 'reveal') { S.fx.drumroll(1); setTimeout(() => (g.result.guesses.some(x => x.pts >= 250) ? S.fx.correct() : S.fx.ding()), 1050); }
    },
  };
})();
