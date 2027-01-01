/* A small original lo-fi lullaby and firework sounds, made in the browser. */
window.Music = (() => {
  let ctx,
    out,
    verb,
    hiss,
    timer,
    bar = 0,
    next = 0,
    on = false,
    party = 0,
    last = 74;
  const hz = (n) => 440 * 2 ** ((n - 69) / 12);
  const chords = [
    [41, 57, 60, 64],
    [40, 55, 59, 62],
    [38, 53, 57, 60],
    [36, 55, 59, 64],
    [41, 57, 60, 67],
    [43, 53, 57, 59],
    [40, 55, 59, 62],
    [45, 55, 60, 64],
  ];
  const scale = [67, 69, 72, 74, 76, 79, 81, 84, 86];
  function noise(sec) {
    const b = ctx.createBuffer(2, ctx.sampleRate * sec, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2.6;
    }
    return b;
  }
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain();
    out.gain.value = 0;
    const lim = ctx.createDynamicsCompressor();
    out.connect(lim).connect(ctx.destination);
    hiss = noise(0.2);
    verb = ctx.createConvolver();
    verb.buffer = noise(2.8);
    const w = ctx.createGain();
    w.gain.value = 0.38;
    verb.connect(w).connect(out);
  }
  function note(n, t, len, vol, type = 'sine') {
    const g = ctx.createGain();
    g.connect(out);
    g.connect(verb);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    [
      [1, 1],
      [2, 0.22],
      [4, 0.06],
    ].forEach(([m, v]) => {
      const o = ctx.createOscillator(),
        k = ctx.createGain();
      o.type = type;
      o.frequency.value = hz(n) * m;
      k.gain.value = v;
      o.connect(k).connect(g);
      o.start(t);
      o.stop(t + len + 0.05);
    });
  }
  function soft(t, vol) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = hiss;
    f.type = 'highpass';
    f.frequency.value = 3800;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    s.connect(f).connect(g).connect(out);
    s.start(t);
  }
  function plan() {
    if (!on) return;
    while (next < ctx.currentTime + 0.4) {
      const beat = 60 / (party > ctx.currentTime ? 104 : 78),
        c = chords[bar % 8];
      note(c[0], next, beat * 1.9, 0.2, 'triangle');
      note(c[0], next + 2.5 * beat, beat * 1.3, 0.13, 'triangle');
      c.slice(1).forEach((n, i) => {
        note(n, next + i * 0.03, beat * 3.6, 0.05);
        note(n, next + 2 * beat + i * 0.03, beat * 1.8, 0.035);
      });
      [1, 3].forEach((b) => soft(next + b * beat, 0.05));
      [0.5, 1.6, 2.5, 3.6].forEach((b) => soft(next + b * beat, 0.014));
      const steps =
        bar % 8 === 7
          ? [0]
          : [
              [0, 1.5, 2, 3],
              [0.5, 2],
              [0, 0.66, 1.5, 3],
              [1, 2.5],
            ][Math.floor(Math.random() * 4)];
      steps.forEach((s, i) => {
        let near = scale.filter((n) => Math.abs(n - last) < 7 && n !== last);
        if (!i)
          near = scale.filter((n) => c.some((x) => (n - x) % 12 === 0) && Math.abs(n - last) < 10);
        if (near.length) last = near[Math.floor(Math.random() * near.length)];
        note(last, next + s * beat, beat * 2.4, 0.13);
      });
      next += beat * 4;
      bar++;
    }
  }
  return {
    get on() {
      return on;
    },
    set(v) {
      try {
        if (!ctx) init();
        on = v;
        ctx.resume();
        out.gain.cancelScheduledValues(0);
        out.gain.setTargetAtTime(v ? 0.75 : 0, ctx.currentTime, 0.25);
        clearInterval(timer);
        if (v) {
          next = ctx.currentTime + 0.15;
          timer = setInterval(plan, 120);
        }
      } catch {
        on = false;
      }
    },
    lively(sec) {
      if (ctx) party = ctx.currentTime + sec;
    },
    boom() {
      if (!on) return;
      const t = ctx.currentTime + 0.25,
        s = ctx.createBufferSource(),
        f = ctx.createBiquadFilter(),
        g = ctx.createGain();
      s.buffer = noise(1.3);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(90, t + 1);
      g.gain.setValueAtTime(0.42, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      s.connect(f).connect(g);
      g.connect(out);
      g.connect(verb);
      s.start(t);
    },
    note(i) {
      if (on) note(scale[i % scale.length], ctx.currentTime, 0.9, 0.16);
    },
    tick(hi) {
      if (on) note(hi ? 86 : 74, ctx.currentTime, 0.7, 0.3);
    },
    chime() {
      if (on) [72, 76, 79, 84].forEach((n, i) => note(n, ctx.currentTime + i * 0.09, 1.6, 0.16));
    },
  };
})();
