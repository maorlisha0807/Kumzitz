// מי מאיתנו? – תצוגות למסך הראשי ולטלפון
GAMES_UI.mostlikely = {
  host(g, c) {
    const title = `<div class="question pop">👉 מי מאיתנו הכי סביר ש${c.esc(g.prompt)}?</div>${g.by ? `<div class="byline">✍️ שאלה של ${c.esc(g.by)}</div>` : ''}`;
    if (g.phase === 'voting') {
      return `${c.roundTag(g)}${title}
        <div class="muted hint">הצביעו בטלפון. מי שמנחש כמו הרוב מרוויח נקודות</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'result') {
      const r = g.result;
      const max = Math.max(1, ...r.tally.map(t => t.count));
      const head = r.winners.length
        ? `<div class="winner pop" style="font-size:7vh">${r.winners.map(c.esc).join(' ו') } ${r.winners.length > 1 ? '🤝' : '🎯'}</div>`
        : `<div class="question">אף אחד לא הצביע 🤷</div>`;
      const bars = r.tally.map((t, i) => `
        <div class="bar pop" style="animation-delay:${0.3 + i * 0.2}s">
          <div class="nm">${c.esc(t.name)}</div>
          <div class="fill" style="width:${Math.round((t.count / max) * 100)}%">${t.count}</div>
          <div class="voters">${t.voters.map(c.esc).join(', ')}</div>
        </div>`).join('');
      return `<div class="question" style="font-size:3.6vh">מי מאיתנו הכי סביר ש${c.esc(g.prompt)}?</div>
        ${head}<div class="tally">${bars}</div>`;
    }
    return '';
  },

  player(g, c) {
    const key = [g.phase, g.round, g.myVote, c.errorMsg].join('|');
    if (g.phase === 'voting') {
      if (g.myVote) {
        return { key, html: `<div class="center"><div class="emoji">🤐</div><div class="big">ההצבעה נקלטה</div>
          <div class="muted">מחכים לשאר…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">
        <div class="muted">סיבוב ${g.round}/${g.totalRounds}</div>
        <div class="big">מי הכי סביר ש${c.esc(g.prompt)}?</div>${g.by ? `<div class="muted">✍️ שאלה של ${c.esc(g.by)}</div>` : ''}
        <div class="list">${(g.candidates || []).map(p =>
          `<button class="opt" data-act="vote" data-payload="${c.esc(JSON.stringify({ target: p.id }))}">${c.esc(p.name)}${p.me ? ' <span class="muted">(אני 🙋)</span>' : ''}</button>`).join('')}</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'result') {
      return { key, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
        ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div><div class="muted">ניחשת כמו הרוב</div>`
          : '<div class="muted">הפעם לא הצבעת כמו הרוב</div>'}</div>` };
    }
    return { key, html: '' };
  },

  sfx(prev, g, S) {
    if (g.phase === 'voting') S.fx.whoosh();
    if (g.phase === 'result') { S.fx.drumroll(1); setTimeout(() => S.fx.ding(), 1050); }
  },
};
