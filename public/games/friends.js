// חארטה על החברים – תצוגות למסך הראשי ולטלפון
GAMES_UI.friends = {
  host(g, c) {
    const subj = g.subject ? `<div class="fr-subj pop">${avatarSvg(g.subject.avatar, 90)}<span>${c.esc(g.subject.name)}</span></div>` : '';
    if (g.phase === 'answer') {
      return `<div class="question pop">🙊 כל אחד עונה בטלפון על שתי שאלות על עצמו</div>
        <div class="muted hint">תענו באמת! אחר כך כולם ינסו לנחש מה כתבתם, ואחרים ינסו לבלבל אותם</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'lie') {
      return `${c.roundTag(g)}${subj}
        <div class="question pop">${c.q(g.question)}</div>
        <div class="muted hint">✍️ כולם חוץ מ${c.esc(g.subject.name)} ממציאים מה הוא/היא ענו</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'choosing') {
      return `${c.roundTag(g)}${subj}
        <div class="question" style="font-size:4vh">${c.q(g.question)}</div>
        <div class="options">${g.options.map((o, i) => `<div class="option pop" style="animation-delay:${i * 0.08}s">${c.esc(o.text)}</div>`).join('')}</div>
        <div class="muted hint">🕵️ מה ${c.esc(g.subject.name)} באמת ענה/תה?</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'reveal') {
      const cards = g.reveal.map((r, i) => {
        const delay = `style="animation-delay:${i * 1.6}s"`;
        if (r.isTruth) {
          const fast = r.choosers.length ? `⚡ ${r.choosers.map((n, k) => `${c.esc(n)} ${c.pts(r.pts[k])}`).join(' · ')}` : 'אף אחד לא זיהה 😅';
          return `<div class="rcard truth pop" ${delay}><div class="ans">✅ ${c.esc(r.text)}</div>
            <div class="verdict">זה מה ש${c.esc(g.subject.name)} באמת כתב/ה!</div><div class="who">${fast}</div></div>`;
        }
        return `<div class="rcard lie pop" ${delay}><div class="ans">${c.esc(r.text)}</div>
          <div class="verdict">שקר של ${r.authors.map(c.esc).join(', ')} ${c.pts(r.points)}</div>
          <div class="who">נפלו: ${r.choosers.map(c.esc).join(', ')}</div></div>`;
      }).join('');
      return `${subj}<div class="question" style="font-size:3.6vh">${c.q(g.question)}</div><div class="reveal">${cards}</div>`;
    }
    return '';
  },

  player(g, c) {
    const key = [g.phase, g.round, g.myLie, g.myChoice, JSON.stringify(g.myQs?.map(x => x.answer)), c.errorMsg].join('|');
    if (g.phase === 'answer') {
      const next = (g.myQs || []).find(x => x.answer == null);
      if (!next) {
        return { key, html: `<div class="center"><div class="emoji">🤐</div><div class="big">התשובות שלך נשמרו</div>
          <div class="muted">${(g.myQs || []).map(x => `${c.q(x.text)}<br><b style="color:var(--sun)">${c.esc(x.answer)}</b>`).join('<br><br>')}</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">
        <div class="muted">שאלה ${next.qi + 1}/${g.myQs.length} · עליך, באמת 🙊</div>
        <div class="big">${c.q(next.text)}</div>
        <form data-act="truth" data-payload='${JSON.stringify({ qi: next.qi })}'>
          <input data-keep="truth${next.qi}" maxlength="40" autocomplete="off" placeholder="התשובה האמיתית שלך">
          ${c.err}<button type="submit">שמירה</button>
        </form>
        <div class="muted" style="font-size:.9rem">קצר וספציפי עובד הכי טוב</div>${c.timer}</div>` };
    }
    if (g.phase === 'lie') {
      if (g.isSubject) {
        return { key, html: `<div class="center"><div class="emoji">🤫</div><div class="big">השאלה הזאת עליך!</div>
          <div class="muted">כולם ממציאים מה ענית. אל תסגיר/י כלום בפרצוף 😄</div>${c.timer}</div>` };
      }
      if (g.myLie) {
        return { key, html: `<div class="center"><div class="emoji">😈</div><div class="big">השקר שלך:</div>
          <div class="big" style="color:var(--sun)">${c.esc(g.myLie)}</div><div class="muted">מחכים לשאר…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">
        <div class="muted">סיבוב ${g.round}/${g.totalRounds}${g.multiplier > 1 ? ' · ניקוד כפול!' : ''}</div>
        <div class="fr-mini">${avatarSvg(g.subject.avatar, 44)}<b>${c.esc(g.subject.name)}</b></div>
        <div class="big">${c.q(g.question)}</div>
        <form data-act="lie">
          <input data-keep="lie${g.round}" maxlength="40" autocomplete="off" placeholder="מה ${c.esc(g.subject.name)} היה עונה?">
          ${c.err}<button type="submit">שלח שקר</button>
        </form>${c.timer}</div>` };
    }
    if (g.phase === 'choosing') {
      if (g.isSubject) {
        return { key, html: `<div class="center"><div class="emoji">🍿</div><div class="big">תראה/י מי מכיר אותך באמת</div>${c.timer}</div>` };
      }
      if (g.myChoice) return { key, html: `<div class="center"><div class="emoji">🤞</div><div class="big">בחרת. מחכים לשאר…</div>${c.timer}</div>` };
      return { key, html: `<div class="center">
        <div class="fr-mini">${avatarSvg(g.subject.avatar, 36)}<b>${c.esc(g.subject.name)}</b></div>
        <div class="big" style="font-size:1.15rem">${c.q(g.question)}</div>
        <div class="list">${g.options.map(o => o.id === g.myOptionId
          ? `<button class="opt mine" disabled>${c.esc(o.text)} (השקר שלך)</button>`
          : `<button class="opt" data-act="choose" data-payload="${c.esc(JSON.stringify({ optionId: o.id }))}">${c.esc(o.text)}</button>`).join('')}</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'reveal') {
      return { key, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
        ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : ''}</div>` };
    }
    return { key, html: '' };
  },

  sfx(prev, g, S) {
    if (g.phase === 'answer') S.fx.whoosh();
    if (g.phase === 'lie') S.fx.boom ? S.fx.boom() : S.fx.whoosh();
    if (g.phase === 'choosing') S.fx.swoosh();
    if (g.phase === 'reveal') g.reveal.forEach((r, i) => setTimeout(() => (r.isTruth ? S.fx.correct() : S.fx.laugh()), i * 1600 + 200));
  },
};
