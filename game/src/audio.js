// Synthesised sound only — no audio files, no network. A tiny engine hum
// whose pitch follows speed, plus beeps for the countdown, a chime for a
// lap, and a short fanfare at the finish. Created on first user gesture.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(freq, dur, when = 0, type = 'sine', vol = 0.16) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (engineGain) engineGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    // speed01: 0..1 of top speed. Silent when the race is not running.
    engine(speed01, running) {
      if (!ctx || muted || !engineGain) return;
      const target = running ? 0.028 + 0.05 * speed01 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + 165 * speed01, ctx.currentTime, 0.06);
    },
    countdown(final) {
      if (!ensure()) return;
      beep(final ? 880 : 440, final ? 0.5 : 0.18, 0, 'square', 0.12);
    },
    lap() {
      beep(660, 0.12, 0, 'sine');
      beep(880, 0.2, 0.1, 'sine');
    },
    boost() {
      beep(220, 0.3, 0, 'sawtooth', 0.1);
      beep(440, 0.3, 0.08, 'sawtooth', 0.1);
    },
    finish() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.28, i * 0.14, 'triangle', 0.16));
    },
    click() {
      beep(700, 0.06, 0, 'sine', 0.08);
    },
  };
}
