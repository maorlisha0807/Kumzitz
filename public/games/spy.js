// המרגל – תצוגות למסך הראשי ולטלפון
(() => {
  const OUTCOME = {
    'caught': ['🎯 המרגל נתפס!', 'וגם לא ניחש את המקום'],
    'caught-guessed': ['🎯 המרגל נתפס…', 'אבל ניחש את המקום ולקח נקודות ניחומים'],
    'escaped': ['🕵️ המרגל ברח!', 'הצבעתם על מישהו אחר'],
    'spy-guessed': ['🕵️ המרגל ניחש את המקום!', 'הוא הבין איפה אתם לפני שתפסתם אותו'],
    'spy-wrong': ['😅 המרגל ניחש לא נכון', 'הוא ניסה להמר על המקום וטעה'],
    'spy-left': ['🚪 המרגל עזב', 'הסיבוב בוטל'],
  };

  GAMES_UI.spy = {
    host(g, c) {
      if (g.phase === 'discuss') {
        return `${c.roundTag(g)}
          <div class="question pop">🕵️ אחד מכם הוא המרגל</div>
          <div class="muted hint">כל אחד רואה בטלפון איפה אתם, חוץ מהמרגל. שאלו אחד את השני שאלות בתורות.<br>
            מתחיל/ה לשאול: <b style="color:var(--sun)">${c.esc(g.firstAsker)}</b></div>
          <div class="loc-grid">${g.locations.map(l => `<span>${c.esc(l)}</span>`).join('')}</div>
          ${c.timer()}
          <div class="muted hint">חושבים שגיליתם? לחצו "מוכנים להצביע" בטלפון</div>
          ${c.chips(g.done)}`;
      }
      if (g.phase === 'voting') {
        return `${c.roundTag(g)}
          <div class="question pop">🗳️ מי המרגל?</div>
          <div class="muted hint">הצביעו בטלפון</div>
          ${c.timer()}${c.chips(g.done)}`;
      }
      if (g.phase === 'spyguess') {
        return `<div class="question pop">🎯 ${c.esc(g.spyName)} נתפס/ה!</div>
          <div class="muted hint">יש לו/ה הזדמנות אחרונה: לנחש איפה אתם</div>${c.timer()}`;
      }
      if (g.phase === 'reveal') {
        const r = g.result;
        const [title, sub] = OUTCOME[r.outcome] || ['', ''];
        const max = Math.max(1, ...r.tally.map(t => t.count));
        return `<h1 class="winner pop" style="font-size:7vh">${title}</h1>
          <div class="muted hint">${sub}</div>
          <div class="question" style="font-size:4vh">המרגל: <span style="color:var(--rose)">${c.esc(r.spyName)}</span> · המקום: <span style="color:var(--sun)">${c.esc(r.location)}</span></div>
          ${r.spyGuess ? `<div class="muted hint">המרגל ניחש: ${c.esc(r.spyGuess)}</div>` : ''}
          ${r.tally.length ? `<div class="tally">${r.tally.map((t, i) => `
            <div class="bar pop" style="animation-delay:${0.3 + i * 0.2}s">
              <div class="nm">${c.esc(t.name)}</div>
              <div class="fill" style="width:${Math.round((t.count / max) * 100)}%">${t.count}</div>
            </div>`).join('')}</div>` : ''}`;
      }
      return '';
    },

    player(g, c) {
      const key = [g.phase, g.round, g.ready, g.myVote, c.errorMsg].join('|');
      const locButtons = g.locations.map(l =>
        `<button class="opt" data-act="spyguess" data-payload="${c.esc(JSON.stringify({ location: l }))}">${c.esc(l)}</button>`).join('');

      if (g.phase === 'discuss') {
        const role = g.isSpy
          ? `<div class="role spy"><div class="emoji">🕵️</div><div class="big">את/ה המרגל!</div>
              <div>תקשיב/י לשאלות ותנסה/י להבין איפה כולם, בלי להיחשף</div></div>
             <details><summary class="muted">אני יודע/ת איפה אנחנו! (ניחוש אחד בלבד)</summary><div class="list" style="margin-top:12px">${locButtons}</div></details>`
          : `<div class="role"><div class="muted">אתם נמצאים ב:</div><div class="big" style="color:var(--sun);font-size:2rem">📍 ${c.esc(g.location)}</div>
              <div class="muted">את/ה לא המרגל. שאל/י שאלות וחפש/י מי לא יודע על מה מדברים</div></div>`;
        return { key, html: `<div class="center" style="gap:14px">
          <div class="muted">סיבוב ${g.round}/${g.totalRounds}</div>${role}
          ${g.ready ? '<div class="muted">✓ סימנת שאת/ה מוכן/ה להצביע</div>' : '<button class="secondary" data-act="ready">🗳️ מוכנים להצביע</button>'}
          ${c.err}${c.timer}</div>` };
      }
      if (g.phase === 'voting') {
        if (g.myVote) return { key, html: `<div class="center"><div class="emoji">🤐</div><div class="big">ההצבעה נקלטה</div>${c.timer}</div>` };
        return { key, html: `<div class="center"><div class="big">מי המרגל?</div>
          ${g.isSpy ? '<div class="muted">(ששש… תצביע/י על מישהו אחר 😉)</div>' : ''}
          <div class="list">${g.candidates.map(p => `<button class="opt" data-act="vote" data-payload="${c.esc(JSON.stringify({ target: p.id }))}">${c.esc(p.name)}</button>`).join('')}</div>
          ${c.err}${c.timer}</div>` };
      }
      if (g.phase === 'spyguess') {
        if (!g.isSpy) return { key, html: `<div class="center"><div class="emoji">😬</div><div class="big">המרגל מנחש…</div>${c.timer}</div>` };
        return { key, html: `<div class="center"><div class="big">נתפסת! 🎯</div><div class="muted">הזדמנות אחרונה: איפה כולם?</div>
          <div class="list">${locButtons}</div>${c.timer}</div>` };
      }
      if (g.phase === 'reveal') {
        return { key, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
          ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : ''}</div>` };
      }
      return { key, html: '' };
    },

    sfx(prev, g, S) {
      if (g.phase === 'discuss') S.fx.whoosh();
      if (g.phase === 'voting') S.fx.swoosh();
      if (g.phase === 'spyguess') S.fx.boom();
      if (g.phase === 'reveal') { S.fx.drumroll(1); setTimeout(() => (['escaped', 'spy-guessed', 'caught-guessed'].includes(g.result.outcome) ? S.fx.laugh() : S.fx.correct()), 1050); }
    },
  };
})();
