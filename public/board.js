// לוח ציור משותף: שומר את הקווים, מצייר על כל canvas[data-board] בדף
const Board = {
  strokes: [],
  turn: null,

  // מעדכנים מהמצב של השרת (שתמיד מכיל את כל מה שהגיע עד עכשיו)
  sync(g, isDrawer) {
    if (!g || !g.strokes) return;
    const turnChanged = this.turn !== g.round;
    this.turn = g.round;
    if (isDrawer && !turnChanged) return; // אצל המצייר הגרסה המקומית תמיד מעודכנת יותר
    this.strokes = JSON.parse(JSON.stringify(g.strokes));
  },

  canvases() { return [...document.querySelectorAll('canvas[data-board]')]; },

  prepare(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(canvas.clientWidth * dpr);
    if (canvas.width !== w) { canvas.width = w; canvas.height = w; }
  },

  drawStroke(canvas, s, from = 0) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    ctx.strokeStyle = s.c;
    ctx.fillStyle = s.c;
    ctx.lineWidth = s.w * W;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const p = s.p;
    if (p.length === 1 || (from === 0 && p.length === 1)) {
      ctx.beginPath();
      ctx.arc(p[0][0] * W, p[0][1] * W, (s.w * W) / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    const start = Math.max(0, from);
    ctx.moveTo(p[start][0] * W, p[start][1] * W);
    for (let i = start + 1; i < p.length; i++) ctx.lineTo(p[i][0] * W, p[i][1] * W);
    ctx.stroke();
  },

  redraw() {
    for (const c of this.canvases()) {
      this.prepare(c);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      for (const s of this.strokes) this.drawStroke(c, s);
    }
  },

  applySeg(seg) {
    let s = this.strokes.find(x => x.id === seg.id);
    if (!s) { s = { id: seg.id, c: seg.c, w: seg.w, p: [] }; this.strokes.push(s); }
    const from = Math.max(0, s.p.length - 1);
    s.p.push(...seg.pts);
    for (const c of this.canvases()) this.drawStroke(c, s, from);
  },

  clear() {
    this.strokes = [];
    this.redraw();
  },
};

window.addEventListener('resize', () => Board.redraw());
