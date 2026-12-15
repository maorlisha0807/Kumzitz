// חארטה – תצוגות למסך הראשי ולטלפון
GAMES_UI.charta = {
  host(g, c) {
    if (g.phase === 'writing') {
      return `${c.roundTag(g)}
        <div class="question pop">${c.q(g.question)}</div>
        <div class="muted hint">✍️ תמציאו תשובה משכנעת בטלפון</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'choosing') {
      return `${c.roundTag(g)}
        <div class="question" style="font-size:4vh">${c.q(g.question)}</div>
        <div class="options">${g.options.map((o, i) =>
          `<div class="option pop" style="animation-delay:${i * 0.08}s">${c.esc(o.text)}</div>`).join('')}</div>
        <div class="muted hint">🕵️ איזו מהן האמת? בחרו בטלפון</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'reveal') {
      const cards = g.reveal.map((r, i) => {
        const delay = `style="animation-delay:${i * 1.6}s"`;
        const choosers = r.choosers.length ? `בחרו: ${r.choosers.map(c.esc).join(', ')}` : 'אף אחד לא בחר 😅';
        if (r.isTruth) {
          // ליד כל מי שזיהה את האמת – כמה נקודות קיבל לפי המהירות
          const fast = r.choosers.length ? `⚡ ${r.choosers.map((n, k) => `${c.esc(n)} ${c.pts(r.pts[k])}`).join(' · ')}` : 'אף אחד לא זיהה 😅';
          return `<div class="rcard truth pop" ${delay}>
            <div class="ans">✅ ${c.esc(r.text)}</div>
            <div class="verdict">האמת!</div>
            <div class="who">${fast}</div></div>`;
        }
        const author = r.isHouse ? 'שקר של הבית 🏠' : `שקר של ${r.authors.map(c.esc).join(', ')} ${c.pts(r.points)}`;
        return `<div class="rcard lie pop" ${delay}>
          <div class="ans">${c.esc(r.text)}</div>
          <div class="verdict">${author}</div>
          <div class="who">${choosers}</div></div>`;
      }).join('');
      return `<div class="question" style="font-size:3.6vh">${c.q(g.question)}</div>
        <div class="reveal">${cards}</div>
        ${g.fact ? `<div class="fact muted pop" style="animation-delay:${g.reveal.length * 1.6}s">💡 ${c.esc(g.fact)}</div>` : ''}`;
    }
    return '';
  },

  player(g, c) {
    const key = [g.phase, g.round, g.myLie, g.myChoice, c.errorMsg].join('|');
    if (g.phase === 'writing') {
      if (g.myLie) {
        return { key, html: `<div class="center"><div class="emoji">🤫</div>
          <div class="big">השקר שלך נשלח:</div><div class="big" style="color:var(--sun)">${c.esc(g.myLie)}</div>
          <div class="muted">מחכים לשאר…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">
        <div class="muted">סיבוב ${g.round}/${g.totalRounds}${g.multiplier > 1 ? ' · ניקוד כפול!' : ''}</div>
        <div class="big">${c.q(g.question)}</div>
        <form data-act="lie">
          <input data-keep="lie${g.round}" maxlength="40" autocomplete="off" placeholder="תמציא תשובה שתעבוד על כולם">
          ${c.err}
          <button type="submit">שלח שקר</button>
        </form>${c.timer}</div>` };
    }
    if (g.phase === 'choosing') {
      if (g.myChoice) {
        return { key, html: `<div class="center"><div class="emoji">🤞</div><div class="big">בחרת. מחכים לשאר…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">
        <div class="big" style="font-size:1.2rem">${c.q(g.question)}</div>
        <div class="muted">מה האמת?</div>
        <div class="list">${g.options.map(o => o.id === g.myOptionId
          ? `<button class="opt mine" disabled>${c.esc(o.text)} (השקר שלך)</button>`
          : `<button class="opt" data-act="choose" data-payload="${c.esc(JSON.stringify({ optionId: o.id }))}">${c.esc(o.text)}</button>`).join('')}</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'reveal') {
      return { key, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
        ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : '<div class="muted">הסיבוב הזה לא הלך… הבא שלך 💪</div>'}</div>` };
    }
    return { key, html: '' };
  },

  // סאונד במסך הראשי
  sfx(prev, g, S) {
    if (g.phase === 'writing') S.fx.whoosh();
    if (g.phase === 'choosing') S.fx.swoosh();
    if (g.phase === 'reveal') {
      // כל כרטיס נחשף אחרי 1.6 שניות – צליל לכל אחד
      g.reveal.forEach((r, i) => setTimeout(() => (r.isTruth ? S.fx.correct() : S.fx.laugh()), i * 1600 + 200));
    }
  },
};
