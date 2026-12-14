// תצייר את זה – תצוגות למסך הראשי ולטלפון
(() => {
  const COLORS = ['#1b1035', '#ff5c8a', '#ff7a3d', '#ffc94a', '#3ee0a8', '#3a7bff', '#8a4b2a', '#ffffff'];

  const hintHtml = (hint, esc) => `<div class="hint-word">${[...hint].map(ch =>
    ch === ' ' ? '<span class="sp"></span>' : `<span class="ch">${ch === '_' ? '' : esc(ch)}</span>`).join('')}</div>`;

  GAMES_UI.draw = {
    host(g, c) {
      const tag = `<div><span class="round-tag">תור ${g.round} מתוך ${g.totalRounds} · 🎨 ${c.esc(g.drawerName)} מצייר/ת${g.multiplier > 1 ? ' · ניקוד כפול!' : ''}</span></div>`;
      const guessed = g.guessed.length
        ? `<div class="chips">${g.guessed.map(x => `<span class="chip done">${c.esc(x.name)} ${c.pts(x.pts)}</span>`).join('')}</div>`
        : '';
      if (g.phase === 'drawing') {
        return `${tag}
          <div class="drawwrap">
            <canvas data-board class="board-canvas"></canvas>
            <div class="side">
              <div class="muted">מה זה?</div>
              ${hintHtml(g.hint, c.esc)}
              ${c.timer()}
              <div class="feed">${g.feed.map(f => `<div class="pop">💬 <b>${c.esc(f.name)}:</b> ${c.esc(f.text)}</div>`).join('')}</div>
              ${guessed}
            </div>
          </div>`;
      }
      if (g.phase === 'reveal') {
        return `${tag}
          <div class="drawwrap">
            <canvas data-board class="board-canvas"></canvas>
            <div class="side">
              <div class="muted">התשובה:</div>
              <div class="question pop">${c.esc(g.word)}</div>
              ${g.guessed.length ? `<div class="muted">ניחשו:</div>${guessed}
                <div class="muted">🎨 ${c.esc(g.drawerName)} ${c.pts(g.drawerGain)}</div>` : '<div class="muted">אף אחד לא ניחש 😅</div>'}
            </div>
          </div>`;
      }
      return '';
    },

    hostMount() { Board.redraw(); },

    player(g, c) {
      if (g.phase === 'drawing' && g.isDrawer) {
        return {
          key: 'draw' + g.round,
          html: `<div class="center" style="gap:12px">
            <div class="muted">תצייר/י (בלי אותיות ומילים!):</div>
            <div class="big" style="color:var(--sun)">${c.esc(g.word)}</div>
            <canvas data-board data-draw class="pad"></canvas>
            <div class="colors">${COLORS.map((col, i) =>
              `<button type="button" class="color ${i === 0 ? 'active' : ''}" data-color="${col}" style="background:${col}" aria-label="צבע">${col === '#ffffff' ? '🧽' : ''}</button>`).join('')}</div>
            <button type="button" class="secondary" data-clear>🗑️ למחוק הכל</button>
            ${c.timer}
          </div>`,
          mount: (app) => mountDrawer(app, c),
        };
      }
      if (g.phase === 'drawing') {
        const key = ['guess', g.round, g.myGuessed, c.errorMsg].join('|');
        return {
          key,
          html: `<div class="center" style="gap:12px">
            <div class="muted">🎨 ${c.esc(g.drawerName)} מצייר/ת</div>
            <canvas data-board class="pad view"></canvas>
            ${hintHtml(g.hint, c.esc)}
            ${g.myGuessed
              ? `<div class="big">ניחשת! 🎉</div><div class="muted">מחכים שכולם ינחשו…</div>`
              : `<form data-act="guess">
                  <input data-keep="guess${g.round}" maxlength="40" autocomplete="off" placeholder="מה זה?">
                  ${c.err}
                  <button type="submit">ניחוש</button>
                </form>`}
            ${c.timer}
          </div>`,
          mount: () => Board.redraw(),
        };
      }
      if (g.phase === 'reveal') {
        return {
          key: 'reveal' + g.round,
          html: `<div class="center"><div class="muted">התשובה:</div><div class="big" style="color:var(--sun)">${c.esc(g.word)}</div>
            ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : '<div class="muted">הפעם לא… בתור הבא 💪</div>'}</div>`,
        };
      }
      return { key: g.phase, html: '' };
    },

    // ---------- סאונד במסך הראשי ----------
    sfx(prev, g, S) {
      if (g.phase === 'drawing') S.fx.whoosh();
      if (g.phase === 'reveal') g.guessed.length ? S.fx.correct() : S.fx.buzz();
    },
    sfxSame(prev, g, S) {
      if (g.guessed.length > prev.guessed.length) S.fx.coin();
      else if (g.feed.length && JSON.stringify(g.feed.at(-1)) !== JSON.stringify(prev.feed.at(-1))) S.fx.blip();
    },
  };

  // ---------- ציור במגע ----------
  function mountDrawer(app, c) {
    Board.redraw();
    const cv = app.querySelector('canvas[data-draw]');
    if (!cv) return;
    let color = COLORS[0], width = 0.012, cur = null, pending = [], n = 0;

    app.querySelectorAll('[data-color]').forEach(b => b.onclick = () => {
      color = b.dataset.color;
      width = color === '#ffffff' ? 0.05 : 0.012;
      app.querySelectorAll('[data-color]').forEach(x => x.classList.toggle('active', x === b));
    });
    const clear = app.querySelector('[data-clear]');
    if (clear) clear.onclick = () => { Board.clear(); c.act('clear', {}); };

    const pos = e => {
      const r = cv.getBoundingClientRect();
      return [+((e.clientX - r.left) / r.width).toFixed(3), +((e.clientY - r.top) / r.height).toFixed(3)];
    };
    function flush() {
      if (!cur || !pending.length) return;
      const seg = { ...cur, pts: pending };
      pending = [];
      Board.applySeg(seg);
      c.act('draw', { seg });
    }
    cv.onpointerdown = e => {
      e.preventDefault();
      cv.setPointerCapture(e.pointerId);
      cur = { id: Date.now().toString(36) + (n++), c: color, w: width };
      pending = [pos(e)];
      flush();
    };
    cv.onpointermove = e => { if (cur) pending.push(pos(e)); };
    cv.onpointerup = cv.onpointercancel = () => { flush(); cur = null; };
    if (window._drawFlush) clearInterval(window._drawFlush);
    window._drawFlush = setInterval(flush, 40);
  }
})();
