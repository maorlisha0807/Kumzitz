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

module.exports = { shuffle, normalize };
