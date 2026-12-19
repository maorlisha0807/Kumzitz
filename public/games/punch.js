// פאנץ' – תצוגות למסך הראשי ולטלפון
GAMES_UI.punch = {
  host(g, c) {
    if (g.phase === 'writing') {
      return `${c.roundTag(g)}
        <div class="question pop">🎤 כל אחד קיבל שתי שאלות לטלפון</div>
        <div class="muted hint">תענו הכי מצחיק שאפשר. כל שאלה הגיעה לשני שחקנים, והקהל יחליט מי ניצח</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    const mu = g.matchup;
    const head = `<div class="round-tag">התמודדות ${mu.index} מתוך ${mu.total}${g.multiplier > 1 ? ' · ניקוד כפול!' : ''}</div>
      <div class="question pop">${c.esc(mu.prompt)}</div>${mu.by ? `<div class="byline">✍️ שאלה של ${c.esc(mu.by)}</div>` : ''}`;
    const box = (text, extra = '', cls = '') => text == null
      ? `<div class="answer empty pop ${cls}">(לא הספיק/ה לענות)${extra}</div>`
      : `<div class="answer pop ${cls}">${c.esc(text)}${extra}</div>`;

    if (g.phase === 'voting') {
      return `${head}
        <div class="versus">${box(mu.a)}<div class="vs">VS</div>${box(mu.b)}</div>
        <div class="muted hint">🗳️ מי יותר מצחיק? הצביעו בטלפון</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'result') {
      const r = g.result;
      const side = (text, name, votes, points, isPunch, win) => box(text, `
        <div class="by">✍️ ${c.esc(name)}</div>
        <div class="votes">${r.forfeit && isPunch ? '🏳️ השני לא ענה, ניקוד מלא!' : votes.length ? `🗳️ ${votes.map(c.esc).join(', ')}` : r.forfeit ? '😴 לא ענה/תה' : 'אף קול'}</div>
        ${points ? `<div class="pts">${c.pts(points)}</div>` : ''}
        ${isPunch ? `<div class="punch-badge">💥 פאנץ'!</div>` : ''}`, win ? 'win' : '');
      const winA = r.votesA.length > r.votesB.length || r.punch === 'a';
      const winB = r.votesB.length > r.votesA.length || r.punch === 'b';
      return `${head}
        <div class="versus">
          ${side(mu.a, r.nameA, r.votesA, r.ptsA, r.punch === 'a', winA)}
          <div class="vs">VS</div>
          ${side(mu.b, r.nameB, r.votesB, r.ptsB, r.punch === 'b', winB)}
        </div>`;
    }
    return '';
  },

  player(g, c) {
    if (g.phase === 'writing') {
      const next = g.myTodo?.[0];
      const key = ['w', g.round, next?.mi, c.errorMsg].join('|');
      if (!next) {
        return { key, html: `<div class="center"><div class="emoji">😎</div><div class="big">ענית על הכל!</div>
          <div class="muted">מחכים לשאר…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">
        <div class="muted">שאלה ${3 - g.myTodo.length} מתוך 2</div>
        <div class="big">${c.esc(next.prompt)}</div>${next.by ? `<div class="muted">✍️ שאלה של ${c.esc(next.by)}</div>` : ''}
        <form data-act="answer" data-payload="${c.esc(JSON.stringify({ mi: next.mi }))}">
          <input data-keep="ans${g.round}-${next.mi}" maxlength="60" autocomplete="off" placeholder="התשובה הכי מצחיקה שלך">
          ${c.err}
          <button type="submit">שלח</button>
        </form>${c.timer}</div>` };
    }
    if (g.phase === 'voting') {
      const mu = g.matchup;
      const key = ['v', g.round, mu.index, g.myVote, c.errorMsg].join('|');
      if (g.inMatchup) {
        return { key, html: `<div class="center"><div class="emoji">🎤</div><div class="big">זו ההתמודדות שלך!</div>
          <div class="muted">תסתכלו על המסך ותתפללו</div>${c.timer}</div>` };
      }
      if (g.myVote) {
        return { key, html: `<div class="center"><div class="emoji">🗳️</div><div class="big">הצבעת!</div>${c.timer}</div>` };
      }
      const btn = (text, s) => text == null ? '' :
        `<button class="opt" data-act="vote" data-payload="${c.esc(JSON.stringify({ side: s }))}">${c.esc(text)}</button>`;
      return { key, html: `<div class="center">
        <div class="big" style="font-size:1.2rem">${c.esc(mu.prompt)}</div>
        <div class="muted">מה יותר מצחיק?</div>
        <div class="list">${btn(mu.a, 'a')}${btn(mu.b, 'b')}</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'result') {
      const key = ['r', g.round, g.matchup.index].join('|');
      return { key, html: `<div class="center"><div class="emoji">👀</div><div class="big">תסתכלו על המסך!</div>
        ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : ''}</div>` };
    }
    return { key: g.phase, html: '' };
  },

  sfx(prev, g, S) {
    if (g.phase === 'writing') S.fx.whoosh();
    if (g.phase === 'voting') S.fx.swoosh();
    if (g.phase === 'result') g.result.punch ? S.fx.boom() : S.fx.ding();
  },
};
