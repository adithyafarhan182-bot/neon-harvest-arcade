// All sound is synthesized with WebAudio: no audio files, no network, nothing to
// load. A tiny bass pulse keeps time under the action; every effect is one short
// oscillator or noise burst, pitched by what just happened.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = null;
  let beat = 0;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, endFreq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  // The pickup note climbs the chain: a low chain hums, a high chain sings.
  const PICKUP_SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
      if (ctx && !musicTimer) {
        musicTimer = window.setInterval(() => {
          if (muted) return;
          beat += 1;
          const roots = [55, 55, 65.41, 49];
          tone(roots[beat % 4], roots[beat % 4], 0.22, 'triangle', 0.10);
          if (beat % 2 === 0) tone(roots[beat % 4] * 2, roots[beat % 4] * 2, 0.1, 'sine', 0.05);
        }, 300);
      }
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    shoot() { tone(920, 320, 0.07, 'square', 0.06); },
    shatter(size) { noise(0.18, 0.16, size === 2 ? 900 : 1600); tone(160, 60, 0.14, 'sawtooth', 0.08); },
    pickup(chain) {
      const note = PICKUP_SCALE[Math.min(chain - 1, PICKUP_SCALE.length - 1)];
      tone(note, note, 0.12, 'sine', 0.12);
      tone(note * 2, note * 2, 0.08, 'sine', 0.05);
    },
    greed() { tone(660, 660, 0.09, 'sine', 0.12); tone(880, 880, 0.09, 'sine', 0.12, 0.09); tone(1320, 1320, 0.16, 'sine', 0.12, 0.18); },
    hit() { tone(220, 40, 0.35, 'sawtooth', 0.2); noise(0.3, 0.22, 700); },
    dash() { noise(0.12, 0.08, 2400); },
    wave() { tone(392, 392, 0.14, 'triangle', 0.12); tone(523, 523, 0.2, 'triangle', 0.12, 0.13); },
    powerup() { tone(523, 784, 0.12, 'sine', 0.12); tone(784, 1047, 0.16, 'sine', 0.12, 0.1); },
    gameOver() { tone(392, 392, 0.2, 'triangle', 0.14); tone(311, 311, 0.2, 'triangle', 0.14, 0.2); tone(233, 110, 0.5, 'triangle', 0.14, 0.4); },
  };
}
