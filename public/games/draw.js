// תצייר את זה – תצוגות למסך הראשי ולטלפון
(() => {
  const COLORS = ['#1b1035', '#7a7a8c', '#ffffff', '#ff3b30', '#ff5c8a', '#ffd6e8', '#ff7a3d', '#ffc94a',
    '#3ee0a8', '#2e9e4f', '#0b5d3b', '#3a7bff', '#7ae0ff', '#8a4bff', '#8a4b2a', '#f5c6a5'];
  const SIZES = [0.008, 0.016, 0.034];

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
            <div class="tools">
              <button type="button" class="tool active" data-tool="pen" aria-label="מכחול">🖌️</button>
              <button type="button" class="tool" data-tool="fill" aria-label="מילוי">🪣</button>
              <button type="button" class="tool" data-tool="erase" aria-label="מחק">🧽</button>
              <button type="button" class="tool" data-spectrum aria-label="כל הצבעים">🌈</button>
              <span class="tsep"></span>
              ${SIZES.map((w, i) => `<button type="button" class="tool size ${i === 1 ? 'active' : ''}" data-size="${i}" aria-label="עובי"><i style="width:${8 + i * 9}px;height:${8 + i * 9}px"></i></button>`).join('')}
            </div>
            <div class="spec-panel" hidden>
              <canvas class="spec"></canvas>
              <div class="spec-row"><span class="spec-now"></span><span class="muted">גררו על הקשת כדי לבחור כל צבע</span></div>
            </div>
            <div class="colors">${COLORS.map((col, i) =>
              `<button type="button" class="color ${i === 0 ? 'active' : ''}" data-color="${col}" style="background:${col}" aria-label="צבע"></button>`).join('')}</div>
            <div class="row2"><button type="button" class="secondary" data-undo>↩️ ביטול</button><button type="button" class="secondary" data-clear>🗑️ למחוק הכל</button></div>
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
    let color = COLORS[0], size = 1, tool = 'pen', cur = null, pending = [], n = 0;
    const width = () => tool === 'erase' ? SIZES[size] * 2.2 : SIZES[size];

    app.querySelectorAll('[data-color]').forEach(b => b.onclick = () => {
      color = b.dataset.color;
      if (tool === 'erase') { tool = 'pen'; app.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('active', x.dataset.tool === 'pen')); }
      app.querySelectorAll('[data-color]').forEach(x => x.classList.toggle('active', x === b));
    });
    app.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => {
      tool = b.dataset.tool;
      app.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('active', x === b));
    });
    app.querySelectorAll('[data-size]').forEach(b => b.onclick = () => {
      size = +b.dataset.size;
      app.querySelectorAll('[data-size]').forEach(x => x.classList.toggle('active', x === b));
    });
    // 🌈 גלגל צבעים רחב: כל הגוונים לרוחב, מבהיר למעלה ומכהה למטה
    const panel = app.querySelector('.spec-panel'), spec = app.querySelector('canvas.spec'), now = app.querySelector('.spec-now');
    const specBtn = app.querySelector('[data-spectrum]');
    const paintSpectrum = () => {
      const dpr = window.devicePixelRatio || 1;
      spec.width = Math.round(spec.clientWidth * dpr); spec.height = Math.round(spec.clientHeight * dpr);
      const x = spec.getContext('2d', { willReadFrequently: true }), W = spec.width, H = spec.height;
      const hue = x.createLinearGradient(0, 0, W, 0);
      ['#ff0000', '#ff8000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#8000ff', '#ff00ff', '#ff0000'].forEach((col, i, a) => hue.addColorStop(i / (a.length - 1), col));
      x.fillStyle = hue; x.fillRect(0, 0, W, H);
      const shade = x.createLinearGradient(0, 0, 0, H);
      shade.addColorStop(0, 'rgba(255,255,255,1)'); shade.addColorStop(0.12, 'rgba(255,255,255,.85)'); shade.addColorStop(0.5, 'rgba(255,255,255,0)');
      shade.addColorStop(0.5, 'rgba(0,0,0,0)'); shade.addColorStop(0.9, 'rgba(0,0,0,.85)'); shade.addColorStop(1, 'rgba(0,0,0,1)');
      x.fillStyle = shade; x.fillRect(0, 0, W, H);
    };
    const pickAt = e => {
      const r = spec.getBoundingClientRect();
      const px = Math.max(0, Math.min(spec.width - 1, Math.round((e.clientX - r.left) / r.width * spec.width)));
      const py = Math.max(0, Math.min(spec.height - 1, Math.round((e.clientY - r.top) / r.height * spec.height)));
      const d = spec.getContext('2d').getImageData(px, py, 1, 1).data;
      color = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
      now.style.background = color;
      app.querySelectorAll('[data-color]').forEach(x => x.classList.remove('active'));
      if (tool === 'erase') { tool = 'pen'; app.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('active', x.dataset.tool === 'pen')); }
    };
    if (specBtn) specBtn.onclick = () => {
      panel.hidden = !panel.hidden;
      specBtn.classList.toggle('active', !panel.hidden);
      if (!panel.hidden) { paintSpectrum(); now.style.background = color; }
    };
    if (spec) {
      let dragging = false;
      spec.onpointerdown = e => { e.preventDefault(); dragging = true; spec.setPointerCapture(e.pointerId); pickAt(e); };
      spec.onpointermove = e => { if (dragging) pickAt(e); };
      spec.onpointerup = spec.onpointercancel = () => { dragging = false; };
    }
    const clear = app.querySelector('[data-clear]');
    if (clear) clear.onclick = () => { Board.clear(); c.act('clear', {}); };
    const undo = app.querySelector('[data-undo]');
    if (undo) undo.onclick = () => { flush(); Board.undo(); c.act('undo', {}); };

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
      if (tool === 'fill') {
        const seg = { id: Date.now().toString(36) + (n++), c: color, f: 1, pts: [pos(e)] };
        Board.applySeg(seg);
        c.act('draw', { seg });
        return;
      }
      cv.setPointerCapture(e.pointerId);
      cur = { id: Date.now().toString(36) + (n++), c: tool === 'erase' ? '#ffffff' : color, w: width() };
      pending = [pos(e)];
      flush();
    };
    cv.onpointermove = e => { if (cur) pending.push(pos(e)); };
    cv.onpointerup = cv.onpointercancel = () => { flush(); cur = null; };
    if (window._drawFlush) clearInterval(window._drawFlush);
    window._drawFlush = setInterval(flush, 40);
  }
})();
