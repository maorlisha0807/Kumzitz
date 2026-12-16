function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// השוואה סלחנית: בלי ניקוד, גרשיים, פיסוק ורווחים כפולים
function normalize(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[֑-ׇ]/g, '')
    .replace(/["'״׳`.,!?\-–—־:;()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// מערבב שאלות שהשחקנים כתבו לתוך החלק של החפיסה שבאמת ישוחק (מושכים מהסוף)
function mixCustom(deck, custom, expect) {
  const k = Math.max(custom.length, Math.min(deck.length, expect));
  for (const item of shuffle(custom)) {
    const pos = deck.length - Math.floor(Math.random() * (k + 1));
    deck.splice(Math.max(0, pos), 0, item);
  }
  return deck;
}

module.exports = { mixCustom, shuffle, normalize };
