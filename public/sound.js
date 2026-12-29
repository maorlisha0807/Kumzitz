// סאונד: כל הצלילים והמוזיקה נוצרים בקוד (Web Audio) – בלי קבצי שמע
const SFX = (() => {
  let ctx = null, master = null, musicBus = null;
  let enabled = false, muted = false;
  let track = null, musicTimer = null, step = 0;

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.7;
    master.connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.16;
    musicBus.connect(master);
  }

  function enable() {
    init();
    if (!ctx) return;
    ctx.resume();
    enabled = true;
    if (track && !musicTimer) startLoop();
  }

  const ready = () => ctx && enabled && !muted;

  function tone(freq, dur, { type = 'sine', vol = 0.25, at = 0, slide = 0, dest, attack = 0.008 } = {}) {
    if (!ready()) return;
    const t = ctx.currentTime + 0.02 + at;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(dest || master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  let noiseBuf = null;
  function noise(dur, { vol = 0.2, at = 0, freq = 3000, q = 0.8, type = 'bandpass', sweepTo, dest } = {}) {
    if (!ready()) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + 0.02 + at;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  // ---------- אפקטים ----------
  const fx = {
    pop()     { tone(520, 0.09, { type: 'triangle', vol: 0.3 }); tone(880, 0.12, { type: 'triangle', vol: 0.3, at: 0.07 }); },
    blip()    { tone(990, 0.07, { type: 'square', vol: 0.08 }); },
    tap()     { tone(700, 0.05, { type: 'triangle', vol: 0.15 }); },
    tick()    { tone(1500, 0.035, { type: 'square', vol: 0.07 }); },
    whoosh()  { noise(0.45, { vol: 0.25, freq: 400, sweepTo: 4000, q: 1.2 }); },
    swoosh()  { noise(0.3, { vol: 0.18, freq: 3000, sweepTo: 500, q: 1 }); },
    ding()    { [1046, 1318, 1568].forEach((f, i) => tone(f, 0.6, { vol: 0.16, at: i * 0.06 })); },
    buzz()    { tone(160, 0.35, { type: 'sawtooth', vol: 0.12, slide: -60 }); tone(155, 0.35, { type: 'square', vol: 0.06 }); },
    boom()    { tone(150, 0.6, { vol: 0.6, slide: -110 }); noise(0.35, { vol: 0.35, freq: 900, type: 'lowpass' }); },
    coin()    { tone(988, 0.08, { type: 'square', vol: 0.1 }); tone(1319, 0.3, { type: 'square', vol: 0.1, at: 0.08 }); },
    correct() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.25, { type: 'triangle', vol: 0.2, at: i * 0.07 })); },
    drumroll(dur = 1.2) { for (let t = 0; t < dur; t += 0.05) noise(0.06, { vol: 0.06 + (t / dur) * 0.12, at: t, freq: 1800, q: 0.6 }); },
    fanfare() {
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) =>
        tone(f, i === 5 ? 0.9 : 0.16, { type: 'triangle', vol: 0.25, at: i * 0.14 }));
      [262, 330, 392].forEach(f => tone(f, 1.2, { type: 'sine', vol: 0.12, at: 0.7 }));
    },
    laugh()   { [0, 0.14, 0.28].forEach((t, i) => tone(700 - i * 60, 0.1, { type: 'triangle', vol: 0.15, at: t, slide: -150 })); },
  };

  // ---------- מוזיקת רקע – לכל משחק אופי משלו ----------
  const N = s => 440 * Math.pow(2, s / 12); // חצאי טונים מ-A4
  const TRACKS = {
    lobby:      { bpm: 100, roots: [-21, -24, -28, -26], arp: [0, 7, 12, 16, 12, 7, 0, 4], wave: 'triangle', hat: true },
    charta:     { bpm: 112, roots: [-24, -24, -28, -29], arp: [0, 3, 7, 3, 12, 7, 3, 7], wave: 'square', hat: true, soft: true },
    punch:      { bpm: 126, roots: [-26, -21, -19, -26], arp: [0, 4, 7, 12, 7, 4, 12, 16], wave: 'triangle', hat: true },
    mostlikely: { bpm: 104, roots: [-28, -31, -26, -21], arp: [0, 4, 7, 11, 7, 4, 0, 7], wave: 'sine', hat: true },
    draw:       { bpm: 90,  roots: [-19, -22, -26, -24], arp: [0, 7, 12, 14, 12, 7, 14, 19], wave: 'sine', hat: false },
    spy:        { bpm: 84,  roots: [-24, -24, -23, -24], arp: [0, 3, 6, 3, 0, 3, 7, 6], wave: 'square', hat: true, soft: true },
    friends:    { bpm: 108, roots: [-26, -29, -24, -31], arp: [0, 4, 7, 9, 7, 4, 9, 12], wave: 'triangle', hat: true },
    bomb:       { bpm: 132, roots: [-24, -22, -27, -25], arp: [0, 3, 7, 12, 7, 3, 10, 7], wave: 'square', hat: true },
    oneword:    { bpm: 116, roots: [-24, -19, -21, -26], arp: [0, 7, 4, 12, 7, 16, 12, 7], wave: 'triangle', hat: true },
    scale:      { bpm: 98,  roots: [-21, -19, -24, -26], arp: [0, 5, 9, 12, 9, 5, 12, 17], wave: 'sine', hat: true },
  };

  function startLoop() {
    stopLoop();
    const t = TRACKS[track];
    if (!t || !ctx) return;
    step = 0;
    const eighth = 60 / t.bpm / 2;
    musicTimer = setInterval(() => {
      if (!ready()) return;
      const bar = Math.floor(step / 8) % t.roots.length;
      const root = t.roots[bar];
      const i = step % 8;
      if (i === 0) tone(N(root - 12), eighth * 7, { type: 'sine', vol: 0.5, dest: musicBus, attack: 0.02 });
      tone(N(root + t.arp[i]), eighth * 0.9, { type: t.wave, vol: t.soft ? 0.12 : 0.22, dest: musicBus });
      if (t.hat && i % 2 === 1) noise(0.04, { vol: 0.12, freq: 8000, type: 'highpass', dest: musicBus });
      step++;
    }, eighth * 1000);
  }

  function stopLoop() {
    if (musicTimer) clearInterval(musicTimer);
    musicTimer = null;
  }

  function music(name) {
    if (name === track) return;
    track = name;
    stopLoop();
    if (name && enabled) startLoop();
  }

  function setMuted(m) {
    muted = m;
    if (master) master.gain.value = m ? 0 : 0.7;
  }

  return { enable, fx, music, setMuted, get muted() { return muted; }, get enabled() { return enabled; } };
})();
