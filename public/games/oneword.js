// מילה אחת – תצוגות למסך הראשי ולטלפון
GAMES_UI.oneword = {
  host(g, c, s) {
    const who = s.players.find(p => p.id === g.guesser);
    const face = who ? avatarSvg(who.avatar, 90) : '';
    const head = `${c.roundTag(g)}<div class="muted" style="font-size:2.4vh">✅ ניחשתם עד עכשיו ${g.wins} מילים</div>`;
    if (g.phase === 'clue') {
      return `${head}<div class="ow-guesser pop">${face}<div class="question">${c.esc(g.guesserName)} מנחש/ת!</div></div>
        <div class="question" style="font-size:3.4vh">🙈 ${c.esc(g.guesserName)}, לא להציץ בטלפונים של אחרים</div>
        <div class="muted hint">כולם כותבים רמז של מילה אחת. רמזים זהים נמחקים, אז תהיו מקוריים</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'check' || g.phase === 'guess') {
      const cards = g.clues.map((x, i) => `<div class="ow-card pop" style="animation-delay:${i * 0.15}s"><b>${c.esc(x.text)}</b><small>${c.esc(x.name)}</small></div>`).join('');
      const gone = g.cancelled ? `<div class="ow-card gone pop" style="animation-delay:${g.clues.length * 0.15}s"><b>🚫 ${g.cancelled}</b><small>רמזים זהים נמחקו</small></div>` : '';
      return `${head}<div class="question">${g.phase === 'check' ? 'בודקים כפילויות… 🔍' : `${c.esc(g.guesserName)}, מה המילה? 🤔`}</div>
        <div class="ow-cards">${cards}${gone}${!cards && !gone ? '<div class="muted">אף אחד לא נתן רמז 😬</div>' : ''}</div>
        ${g.phase === 'guess' ? c.timer() : ''}`;
    }
    if (g.phase === 'reveal') {
      const all = g.all.map(x => `<div class="ow-card ${x.cancelled ? 'gone' : ''}"><b>${c.esc(x.text)}</b><small>${c.esc(x.name)}${x.cancelled ? ' · נמחק' : ''}</small></div>`).join('');
      const verdict = g.correct
        ? `<div class="winner pop" style="font-size:7vh">🎉 ${c.esc(g.guesserName)} ניחש/ה!</div>`
        : `<div class="question pop">${g.guess ? `${c.esc(g.guesserName)} ניחש/ה "${c.esc(g.guess)}" ❌` : `${c.esc(g.guesserName)} ויתר/ה 🤷`}</div>`;
      return `<div class="muted" style="font-size:3vh">המילה הייתה</div><div class="ow-word pop">${c.esc(g.word)}</div>
        ${verdict}<div class="ow-cards small">${all}</div>`;
    }
    return '';
  },

  player(g, c) {
    const key = [g.phase, g.round, g.myClue, g.isGuesser, c.errorMsg].join('|');
    const tag = `<div class="muted">מילה ${g.round}/${g.totalRounds}</div>`;
    if (g.phase === 'clue') {
      if (g.isGuesser) {
        return { key, html: `<div class="center"><div class="emoji">🙈</div><div class="big">את/ה המנחש/ת!</div>
          <div class="muted">כולם כותבים לך רמזים. בינתיים, לא להציץ 😄</div>${c.timer}</div>` };
      }
      if (g.myClue) {
        return { key, html: `<div class="center"><div class="emoji">☝️</div><div class="big">הרמז שלך: ${c.esc(g.myClue)}</div>
          <div class="muted">מקווים שאף אחד לא כתב אותו דבר…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">${tag}
        <div class="muted">המילה הסודית (אל תראו ל${c.esc(g.guesserName)}!)</div>
        <div class="ow-secret">${c.esc(g.word)}</div>
        <form data-act="clue"><input data-keep="clue" maxlength="18" placeholder="רמז של מילה אחת" autocomplete="off">
          <button type="submit">שליחה</button></form>
        <div class="muted" style="font-size:.9rem">רמז שמישהו אחר כתב בדיוק כמוהו יימחק</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'check') {
      return { key, html: `<div class="center"><div class="emoji">🔍</div><div class="big">בודקים כפילויות…</div>
        ${g.myCancelled ? '<div class="error">אוי! מישהו כתב בדיוק כמוך, הרמז שלך נמחק 🚫</div>' : ''}</div>` };
    }
    if (g.phase === 'guess') {
      if (g.isGuesser) {
        return { key, html: `<div class="center">
          <div class="big">מה המילה? 🤔</div>
          <div class="ow-clues">${g.clues.map(x => `<b>${c.esc(x.text)}</b>`).join('') || '<div class="muted">אין רמזים 😬</div>'}</div>
          ${g.cancelled ? `<div class="muted">🚫 ${g.cancelled} רמזים נמחקו</div>` : ''}
          <form data-act="guess"><input data-keep="guess" maxlength="40" placeholder="הניחוש שלך" autocomplete="off"><button type="submit">ניחוש!</button></form>
          <button class="secondary" data-act="guess" data-payload='{"skip":true}'>לא יודע/ת, מוותר/ת</button>
          ${c.err}${c.timer}</div>` };
      }
      return { key, html: `<div class="center"><div class="emoji">🤞</div><div class="big">${c.esc(g.guesserName)} מנחש/ת…</div>
        <div class="muted">המילה: <b>${c.esc(g.word)}</b></div>${g.myCancelled ? '<div class="muted">הרמז שלך נמחק 🚫</div>' : ''}${c.timer}</div>` };
    }
    if (g.phase === 'reveal') {
      return { key, html: `<div class="center"><div class="emoji">${g.correct ? '🎉' : '😅'}</div>
        <div class="big">${g.correct ? 'הצלחתם!' : 'לא הפעם'}</div><div class="muted">המילה: ${c.esc(g.word)}</div>
        ${g.myGain ? `<div class="gain"><bdi dir="ltr">+${g.myGain.toLocaleString('he-IL')}</bdi></div>` : ''}</div>` };
    }
    return { key, html: '' };
  },

  sfx(prev, g, S) {
    if (g.phase === 'clue') S.fx.whoosh();
    if (g.phase === 'check') S.fx.drumroll(1);
    if (g.phase === 'guess') S.fx.ding();
    if (g.phase === 'reveal') g.correct ? S.fx.fanfare() : S.fx.buzz();
  },
};
