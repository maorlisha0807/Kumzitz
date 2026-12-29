// פצצה – תצוגות למסך הראשי ולטלפון
(() => {
  const bombSvg = (size, cls = '') => `<svg class="bomb ${cls}" width="${size}" height="${size}" viewBox="0 0 100 100" style="overflow:visible">
    <path d="M62 22 Q72 8 84 10 Q92 12 92 4" stroke="#c9a46a" stroke-width="4" fill="none" stroke-linecap="round"/>
    <g class="fuse-fire"><circle cx="92" cy="4" r="7" fill="#ffc94a" opacity=".9"/><circle cx="92" cy="4" r="4" fill="#fff"/></g>
    <rect x="52" y="20" width="16" height="12" rx="3" transform="rotate(35 60 26)" fill="#55506b"/>
    <circle cx="46" cy="58" r="34" fill="#2b2540"/>
    <circle cx="46" cy="58" r="34" fill="url(#bombg)"/>
    <ellipse cx="34" cy="44" rx="9" ry="6" fill="#fff" opacity=".35" transform="rotate(-30 34 44)"/>
    <defs><radialGradient id="bombg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#5a5470"/><stop offset="1" stop-color="#15111f"/></radialGradient></defs>
  </svg>`;
  const hearts = (n, max) => '❤️'.repeat(Math.max(0, n)) + '🖤'.repeat(Math.max(0, max - n));
  const avOf = (s, id) => (s && s.players || []).find(p => p.id === id)?.avatar;
  const catTitle = (g, c) => g.category ? `${c.esc(g.category.e)} ${c.esc(g.category.t)}` : '';

  // טיקטוק ברקע בזמן שהפצצה בדרך (מאיץ עם הזמן)
  let tickTimer = null;
  const stopTick = () => { if (tickTimer) clearTimeout(tickTimer); tickTimer = null; };
  const startTick = S => {
    stopTick();
    const t0 = Date.now();
    const loop = () => {
      // אם יצאנו מהשלב (או מהמשחק) – מפסיקים לתקתק
      if (typeof state === 'undefined' || !state || state.phase !== 'playing' || state.gameId !== 'bomb' || state.g?.phase !== 'live') return stopTick();
      try { S.fx.tick(); } catch {}
      const el = (Date.now() - t0) / 1000;
      tickTimer = setTimeout(loop, Math.max(180, 720 - el * 14));
    };
    loop();
  };

  GAMES_UI.bomb = {
    host(g, c, s) {
      const row = `<div class="bomb-players">${g.lives.map(p => `
        <div class="bp ${p.lives ? '' : 'out'} ${g.phase === 'live' && p.id === g.holder ? 'hold' : ''} ${g.phase === 'boom' && g.victim && p.id === g.victim.id ? 'hit' : ''}">
          ${g.phase === 'live' && p.id === g.holder ? `<div class="bp-bomb">${bombSvg(70, 'shake')}</div>` : ''}
          ${avatarSvg(avOf(s, p.id), 70)}<div class="bp-n">${c.esc(p.name)}</div><div class="bp-h">${hearts(p.lives, g.maxLives)}</div></div>`).join('')}</div>`;
      const cat = `<div class="bomb-cat pop">${catTitle(g, c)}</div>`;
      if (g.phase === 'intro') {
        return `${c.roundTag(g)}<div class="muted" style="font-size:3vh">הקטגוריה:</div>${cat}
          <div class="question" style="font-size:3.4vh">💣 הפצצה יוצאת לדרך… תכינו תשובות!</div>${row}`;
      }
      const said = `<div class="bomb-said">${g.said.map(x => `<span>${c.esc(x.text)}<small>${c.esc(x.name)}</small></span>`).join('')}</div>`;
      if (g.phase === 'live') {
        let mid;
        if (g.pending && g.pending.checking) {
          mid = `<div class="bomb-pending pop"><small>${c.esc(g.pending.name)} כתב/ה:</small><b>${c.esc(g.pending.text)}</b>
            <div class="muted bomb-ai">🤖 בודק אם זה מתאים…</div></div>`;
        } else if (g.pending) {
          mid = `<div class="bomb-pending pop"><small>${c.esc(g.pending.name)} כתב/ה:</small><b>${c.esc(g.pending.text)}</b>
            <div class="bomb-review"><i></i></div><div class="muted">לא מתאים? 👎 בטלפון · ${g.pending.vetoes}/${g.pending.needed} פסילות</div></div>`;
        } else if (g.rejected) {
          mid = `<div class="bomb-reject pop">${g.rejected.by === 'ai' ? '🤖' : '👎'} "${c.esc(g.rejected.text)}" ${g.rejected.by === 'ai' ? 'לא מתאים לקטגוריה' : 'נפסל'}! הפצצה נשארת אצל ${c.esc(g.rejected.name)}</div>`;
        } else {
          mid = `<div class="question" style="font-size:4vh">💣 הפצצה אצל <span style="color:var(--sun)">${c.esc(g.holderName || '')}</span>!</div>`;
        }
        return `${c.roundTag(g)}${cat}${said}${mid}${row}`;
      }
      if (g.phase === 'boom') {
        const v = g.victim || {};
        return `<div class="bomb-boom pop">💥</div>
          <div class="question" style="font-size:5vh">בום! הפצצה התפוצצה אצל <span style="color:var(--rose)">${c.esc(v.name || '')}</span></div>
          ${v.typing ? `<div class="muted" style="font-size:2.6vh">באמצע שניסה/תה להעביר "${c.esc(v.typing)}" 😅</div>` : ''}
          <div class="muted" style="font-size:2.4vh">${g.saidCount} תשובות ב${catTitle(g, c)}</div>${row}`;
      }
      return '';
    },

    player(g, c) {
      const key = [g.phase, g.round, g.isHolder, g.pending && g.pending.text, g.pending && g.pending.checking, g.myVeto, g.rejected && g.rejected.text, g.saidCount, g.myLives, c.errorMsg].join('|');
      const cat = `<div class="bomb-catp">${catTitle(g, c)}</div>`;
      const mini = g.said.length ? `<div class="spy-mini">${g.said.slice(-8).map(x => `<span>${c.esc(x.text)}</span>`).join('')}</div>` : '';
      if (g.phase === 'intro') {
        return { key, html: `<div class="center">${bombSvg(110, 'shake')}<div class="muted">הקטגוריה:</div>${cat}
          <div class="big">תכינו תשובות! 🧠</div><div class="muted">${hearts(g.myLives, g.maxLives)}</div></div>` };
      }
      if (g.phase === 'live') {
        if (g.isHolder && g.mine) {
          return { key, html: `<div class="center">${bombSvg(120, 'shake fast')}<div class="big">${g.pending.checking ? '🤖 בודק אם זה מתאים…' : '⏳ החבר\'ה בודקים…'}</div>
            <div class="ow-secret">${c.esc(g.pending.text)}</div><div class="muted">הפצצה עדיין אצלך! מחזיקים אצבעות 🤞</div></div>` };
        }
        if (g.isHolder) {
          return { key, html: `<div class="center" style="gap:12px">${bombSvg(120, 'shake fast')}
            <div class="big" style="color:var(--rose)">💣 הפצצה אצלך!</div>${cat}
            ${g.rejected ? `<div class="error">${g.rejected.by === 'ai' ? `🤖 "${c.esc(g.rejected.text)}" לא מתאים לקטגוריה` : `👎 החבר'ה פסלו את "${c.esc(g.rejected.text)}"`}. עוד תשובה, מהר!</div>` : ''}
            <form data-act="answer"><input data-keep="bomb${g.round}-${g.saidCount}" maxlength="30" placeholder="תשובה מהירה…" autocomplete="off" enterkeyhint="send">
              <button type="submit">שליחה והעברה 💨</button></form>
            ${c.err}<div class="muted" style="font-size:.85rem">אסור לחזור על תשובה שכבר נאמרה</div>${mini}</div>` };
        }
        if (g.pending && g.pending.checking) {
          return { key, html: `<div class="center"><div class="muted">${c.esc(g.pending.name)} כתב/ה ב${catTitle(g, c)}:</div>
            <div class="ow-secret">${c.esc(g.pending.text)}</div><div class="big">🤖 בודק…</div></div>` };
        }
        if (g.pending) {
          return { key, html: `<div class="center">
            <div class="muted">${c.esc(g.pending.name)} כתב/ה ב${catTitle(g, c)}:</div>
            <div class="ow-secret">${c.esc(g.pending.text)}</div>
            ${g.myVeto ? '<div class="big">👎 פסלת</div><div class="muted">מחכים לשאר…</div>'
              : `<button class="bomb-veto" data-act="veto">👎 לא נחשב!</button><div class="muted">מתאים? לא צריך לעשות כלום</div>`}
            ${c.err}</div>` };
        }
        return { key, html: `<div class="center">${bombSvg(100, 'shake')}
          <div class="big">הפצצה אצל ${c.esc(g.holderName || '')}… 😬</div>${cat}
          ${g.out ? '<div class="muted">נגמרו לך הלבבות 💀 אבל אפשר עדיין לפסול תשובות</div>' : '<div class="muted">תכינו תשובה, אולי היא תגיע אליכם!</div>'}
          <div class="muted">${hearts(g.myLives, g.maxLives)}</div>${mini}</div>` };
      }
      if (g.phase === 'boom') {
        if (g.isVictim) {
          return { key, html: `<div class="bomb-red"></div><div class="center"><div class="bomb-boom small">💥</div>
            <div class="big" style="font-size:2.6rem">בום!</div><div class="big">${g.myLives ? 'איבדת לב 💔' : 'נגמרו לך הלבבות 💀'}</div>
            <div style="font-size:2rem">${hearts(g.myLives, g.maxLives)}</div>
            <div class="muted" style="color:#ffd6de">${g.myLives ? `נשארו לך עוד ${g.myLives === 1 ? 'לב אחד' : g.myLives + ' לבבות'}` : 'אפשר עדיין לפסול תשובות של אחרים'}</div></div>` };
        }
        return { key, html: `<div class="center"><div class="emoji">😅</div><div class="big">שרדת!</div>
          ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : ''}
          <div class="muted">הפצצה התפוצצה אצל ${c.esc(g.victim ? g.victim.name : '')} 💥</div></div>` };
      }
      return { key, html: '' };
    },

    sfxSame(prev, g, S) {
      if (g.phase !== 'live') return;
      if (prev.holder !== g.holder) S.fx.whoosh();
      if (!prev.rejected && g.rejected) S.fx.buzz();
      if (!prev.pending && g.pending) S.fx.pop();
    },

    sfx(prev, g, S) {
      if (g.phase === 'intro') { stopTick(); S.fx.whoosh(); }
      if (g.phase === 'live') startTick(S);
      if (g.phase === 'boom') { stopTick(); S.fx.boom(); setTimeout(() => S.fx.boom(), 120); }
      if (g.phase === 'scores' || g.phase === 'end') stopTick();
    },
  };
})();
