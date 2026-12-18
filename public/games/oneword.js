// בקיצור – תצוגות למסך הראשי ולטלפון
const twoWords = (g, cls = '') => g.wordCount > 1 ? `<div class="ow-multi ${cls}">🔤 צירוף של ${g.wordCount} מילים, לא מילה אחת</div>` : '';

GAMES_UI.oneword = {
  host(g, c, s) {
    const who = s.players.find(p => p.id === g.guesser);
    const face = who ? avatarSvg(who.avatar, 90) : '';
    const head = `${c.roundTag(g)}<div class="muted" style="font-size:2.4vh">✅ ניחשתם עד עכשיו ${g.wins} מילים</div>`;
    if (g.phase === 'clue') {
      return `${head}<div class="ow-guesser pop">${face}<div class="question">${c.esc(g.guesserName)} מנחש/ת!</div></div>
        <div class="question" style="font-size:3.4vh">🙈 ${c.esc(g.guesserName)}, לא להציץ בטלפונים של אחרים</div>${twoWords(g)}
        <div class="muted hint">כולם כותבים רמז קצר, מילה או שתיים. כתבתם אותו רמז? הוא יופיע פעם אחת, משותף לכולכם</div>
        ${c.timer()}${c.chips(g.done)}`;
    }
    if (g.phase === 'check' || g.phase === 'guess') {
      const cards = g.clues.map((x, i) => `<div class="ow-card pop ${x.names.length > 1 ? 'shared' : ''}" style="animation-delay:${i * 0.15}s"><b>${c.esc(x.text)}</b><small>${x.names.length > 1 ? '🤝 ' : ''}${x.names.map(c.esc).join(' + ')}</small></div>`).join('');
      return `${head}<div class="question">${g.phase === 'check' ? 'מאחדים רמזים זהים… 🤝' : `${c.esc(g.guesserName)}, מה ${g.wordCount > 1 ? 'הצירוף' : 'המילה'}? 🤔`}</div>${twoWords(g)}
        <div class="ow-cards">${cards || '<div class="muted">אף אחד לא נתן רמז 😬</div>'}</div>
        ${g.phase === 'guess' ? c.timer() : ''}`;
    }
    if (g.phase === 'reveal') {
      const all = g.all.map(x => `<div class="ow-card ${x.names.length > 1 ? 'shared' : ''}"><b>${c.esc(x.text)}</b><small>${x.names.length > 1 ? '🤝 ' : ''}${x.names.map(c.esc).join(' + ')}</small></div>`).join('');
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
          <div class="muted">כולם כותבים לך רמזים. בינתיים, לא להציץ 😄</div>${twoWords(g, 'phone')}${c.timer}</div>` };
      }
      if (g.myClue) {
        return { key, html: `<div class="center"><div class="emoji">🤏</div><div class="big">הרמז שלך: ${c.esc(g.myClue)}</div>
          <div class="muted">מחכים לשאר הרמזים…</div>${c.timer}</div>` };
      }
      return { key, html: `<div class="center">${tag}
        <div class="muted">המילה הסודית (אל תראו ל${c.esc(g.guesserName)}!)</div>
        <div class="ow-secret">${c.esc(g.word)}</div>${twoWords(g, 'phone')}
        <form data-act="clue"><input data-keep="clue" maxlength="26" placeholder="רמז קצר: מילה או שתיים" autocomplete="off">
          <button type="submit">שליחה</button></form>
        <div class="muted" style="font-size:.9rem">אם מישהו כתב בדיוק כמוך, הרמז יהיה משותף לשניכם 🤝</div>
        ${c.err}${c.timer}</div>` };
    }
    if (g.phase === 'check') {
      return { key, html: `<div class="center"><div class="emoji">🤝</div><div class="big">מאחדים רמזים זהים…</div>
        ${g.myShared ? `<div class="muted">כתבת בדיוק כמו ${g.myShared.map(c.esc).join(' ו')}! הרמז משותף לכם</div>` : ''}</div>` };
    }
    if (g.phase === 'guess') {
      if (g.isGuesser) {
        return { key, html: `<div class="center">
          <div class="big">מה ${g.wordCount > 1 ? 'הצירוף' : 'המילה'}? 🤔</div>${twoWords(g, 'phone')}
          <div class="ow-clues">${g.clues.map(x => `<b>${c.esc(x.text)}${x.names.length > 1 ? ` <small>×${x.names.length}</small>` : ''}</b>`).join('') || '<div class="muted">אין רמזים 😬</div>'}</div>
          <form data-act="guess"><input data-keep="guess" maxlength="40" placeholder="הניחוש שלך" autocomplete="off"><button type="submit">ניחוש!</button></form>
          <button class="secondary" data-act="guess" data-payload='{"skip":true}'>לא יודע/ת, מוותר/ת</button>
          ${c.err}${c.timer}</div>` };
      }
      return { key, html: `<div class="center"><div class="emoji">🤞</div><div class="big">${c.esc(g.guesserName)} מנחש/ת…</div>
        <div class="muted">המילה: <b>${c.esc(g.word)}</b></div>${g.myShared ? '<div class="muted">🤝 הרמז שלך משותף</div>' : ''}${c.timer}</div>` };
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
