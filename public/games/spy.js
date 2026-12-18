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
      if (g.phase === 'clues') {
        const words = g.words.map((w, i) => `<div class="spy-word ${w.text ? '' : 'skip'} ${i === g.words.length - 1 ? 'pop' : ''}"><small>${c.esc(w.name)}</small><b>${w.text ? c.esc(w.text) : '⏳'}</b></div>`).join('');
        return `${c.roundTag(g)}
          <div class="question pop" style="font-size:4.2vh">🕵️ אחד מכם הוא המרגל</div>
          <div class="spy-turn">✍️ תור של <b>${c.esc(g.currentName || '')}</b> לכתוב מילה קשורה <span class="muted">(סבב ${g.lap}/${g.laps})</span></div>
          ${c.timer()}
          <div class="spy-words">${words || '<div class="muted">המילים יופיעו כאן</div>'}</div>
          <div class="loc-grid small">${g.locations.map(l => `<span>${c.esc(l)}</span>`).join('')}</div>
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

      if (g.phase === 'clues') {
        const role = g.isSpy
          ? `<div class="role spy"><div class="emoji">🕵️</div><div class="big">את/ה המרגל!</div>
              ${g.spyHint ? `<div class="spy-hint">💡 רמז: ${c.esc(g.spyHint)}</div>` : ''}
              <div>תסתכל/י על המילים של כולם ותנסה/י להבין איפה אתם, בלי להיחשף</div></div>`
          : `<div class="role"><div class="muted">אתם נמצאים ב:</div><div class="big" style="color:var(--sun);font-size:2rem">📍 ${c.esc(g.location)}</div>
              <div class="muted">כתבו מילים קשורות, אבל לא ברורות מדי… המרגל מקשיב 👀</div></div>`;
        const words = g.words.length ? `<div class="spy-mini">${g.words.map(w => `<span>${c.esc(w.name)}: <b>${w.text ? c.esc(w.text) : '⏳'}</b></span>`).join('')}</div>` : '';
        const spyGuess = g.isSpy ? `<details><summary class="muted">אני יודע/ת איפה אנחנו! (ניחוש אחד בלבד)</summary><div class="list" style="margin-top:12px">${locButtons}</div></details>` : '';
        if (g.myTurn) {
          return { key: [key, 'turn', g.words.length].join('|'), html: `<div class="center" style="gap:12px">
            <div class="big">✍️ התור שלך!</div>${role}
            <form data-act="word"><input data-keep="spyword${g.round}-${g.words.length}" maxlength="20" placeholder="מילה קשורה (עד 2 מילים)" autocomplete="off">
              <button type="submit">שליחה</button></form>
            ${c.err}${c.timer}${words}${spyGuess}</div>` };
        }
        return { key: [key, g.words.length, g.current].join('|'), html: `<div class="center" style="gap:12px">
          <div class="muted">סיבוב ${g.round}/${g.totalRounds} · ✍️ תור של ${c.esc(g.currentName || '')}</div>${role}${words}
          ${g.ready ? '<div class="muted">✓ סימנת שאת/ה מוכן/ה להצביע</div>' : '<button class="secondary" data-act="ready">🗳️ מוכנים להצביע</button>'}
          ${c.err}${c.timer}${spyGuess}</div>` };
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

    sfxSame(prev, g, S) {
      if (g.words.length > prev.words.length) S.fx.blip();
    },

    sfx(prev, g, S) {
      if (g.phase === 'clues') S.fx.whoosh();
      if (g.phase === 'voting') S.fx.swoosh();
      if (g.phase === 'spyguess') S.fx.boom();
      if (g.phase === 'reveal') { S.fx.drumroll(1); setTimeout(() => (['escaped', 'spy-guessed', 'caught-guessed'].includes(g.result.outcome) ? S.fx.laugh() : S.fx.correct()), 1050); }
    },
  };
})();
