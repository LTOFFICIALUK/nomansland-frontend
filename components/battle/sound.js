// Synthesised battlefield audio. Nothing loads until the user turns sound on.
export function createSound() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let lastShot = 0;

  function burst({ dur, freq, q = 1, gain = 1, type = 'lowpass', sweep = 0 }) {
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), ctx.currentTime + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(); src.stop(ctx.currentTime + dur);
  }

  return {
    boom(power = 1) {
      burst({ dur: 0.9 + power * 0.6, freq: 420, gain: 0.9 * Math.min(1.4, power), sweep: 0.15 });
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(70, ctx.currentTime); o.frequency.exponentialRampToValueAtTime(28, ctx.currentTime + 0.6);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.8 * power, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
      o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 0.75);
    },
    shot() {
      const now = performance.now(); if (now - lastShot < 70) return; lastShot = now;
      burst({ dur: 0.08, freq: 2200, type: 'bandpass', q: 0.8, gain: 0.25 });
    },
    resume() { return ctx.resume(); },
    close() { ctx.close(); },
  };
}
