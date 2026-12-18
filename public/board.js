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

  // מילוי אזור (כמו דלי צבע), עם סובלנות קטנה לקצוות מוחלקים
  fill(canvas, s) {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const W = canvas.width, H = canvas.height;
    const x0 = Math.min(W - 1, Math.floor(s.p[0][0] * W)), y0 = Math.min(H - 1, Math.floor(s.p[0][1] * H));
    const img = ctx.getImageData(0, 0, W, H), d = img.data;
    const hex = s.c.replace('#', '');
    const fr = parseInt(hex.slice(0, 2), 16), fg = parseInt(hex.slice(2, 4), 16), fb = parseInt(hex.slice(4, 6), 16);
    const i0 = (y0 * W + x0) * 4;
    const tr = d[i0], tg = d[i0 + 1], tb = d[i0 + 2];
    if (Math.abs(tr - fr) + Math.abs(tg - fg) + Math.abs(tb - fb) < 10) return;
    const TOL = 110;
    const near = i => Math.abs(d[i] - tr) + Math.abs(d[i + 1] - tg) + Math.abs(d[i + 2] - tb) <= TOL;
    const seen = new Uint8Array(W * H);
    const stack = [x0, y0];
    const paint = i => { d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255; };
    while (stack.length) {
      const y = stack.pop(), x = stack.pop();
      let l = x;
      while (l >= 0 && !seen[y * W + l] && near((y * W + l) * 4)) l--;
      l++;
      let up = false, down = false;
      for (let r = l; r < W && !seen[y * W + r] && near((y * W + r) * 4); r++) {
        seen[y * W + r] = 1; paint((y * W + r) * 4);
        if (y > 0) { const ok = !seen[(y - 1) * W + r] && near(((y - 1) * W + r) * 4); if (ok && !up) { stack.push(r, y - 1); up = true; } else if (!ok) up = false; }
        if (y < H - 1) { const ok = !seen[(y + 1) * W + r] && near(((y + 1) * W + r) * 4); if (ok && !down) { stack.push(r, y + 1); down = true; } else if (!ok) down = false; }
      }
    }
    ctx.putImageData(img, 0, 0);
  },

  drawStroke(canvas, s, from = 0) {
    if (s.f) return this.fill(canvas, s);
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
    if (seg.f) {
      const s = { id: seg.id, c: seg.c, f: 1, p: [seg.pts[0]] };
      this.strokes.push(s);
      for (const c of this.canvases()) this.fill(c, s);
      return;
    }
    let s = this.strokes.find(x => x.id === seg.id);
    if (!s) { s = { id: seg.id, c: seg.c, w: seg.w, p: [] }; this.strokes.push(s); }
    const from = Math.max(0, s.p.length - 1);
    s.p.push(...seg.pts);
    for (const c of this.canvases()) this.drawStroke(c, s, from);
  },

  undo() {
    this.strokes.pop();
    this.redraw();
  },

  clear() {
    this.strokes = [];
    this.redraw();
  },
};

window.addEventListener('resize', () => Board.redraw());
