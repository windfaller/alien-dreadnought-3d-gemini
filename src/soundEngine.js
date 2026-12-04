/**
 * Procedural Web Audio Sci-Fi Sound Synthesizer (Zero external audio files!)
 * Generates cosmic engine sub-bass drone, hydraulic claw unfolding servo sweep,
 * rising Dyson core charge whine, and cataclysmic stellar super-cannon discharge.
 */

export function createSciFiSoundEngine() {
  let ctx = null;
  let enabled = false;
  let droneGain = null;
  let droneOsc1 = null;
  let droneOsc2 = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      // Continuous deep starship reactor sub-bass drone
      droneGain = ctx.createGain();
      droneGain.gain.value = 0.0;
      droneGain.connect(ctx.destination);

      droneOsc1 = ctx.createOscillator();
      droneOsc1.type = 'sawtooth';
      droneOsc1.frequency.value = 46;

      droneOsc2 = ctx.createOscillator();
      droneOsc2.type = 'sine';
      droneOsc2.frequency.value = 69;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 135;

      droneOsc1.connect(lp);
      droneOsc2.connect(lp);
      lp.connect(droneGain);
      droneOsc1.start();
      droneOsc2.start();
    }
    if (ctx.state === 'suspended') {
      ctx.resume();
    }
    return true;
  }

  function toggle() {
    if (!ensureContext()) return false;
    enabled = !enabled;
    const now = ctx.currentTime;
    droneGain.gain.cancelScheduledValues(now);
    droneGain.gain.setTargetAtTime(enabled ? 0.09 : 0.0, now, 0.25);
    return enabled;
  }

  function playTransformClank(opening = true) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(opening ? 95 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(opening ? 215 : 82, now + 0.85);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  function playChargeUp(durationSec = 1.05) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + durationSec);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + durationSec * 0.85);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.1);
  }

  function playCannonBlast() {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;

    // 1. Sub-bass seismic drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.8);
    subGain.gain.setValueAtTime(0.38, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 2.15);

    // 2. Filtered white-noise plasma roar
    const bufLen = Math.floor(ctx.sampleRate * 2.2);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.9));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(140, now + 2.0);
    filter.Q.value = 1.4;

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  return {
    isEnabled: () => enabled,
    toggle,
    playTransformClank,
    playChargeUp,
    playCannonBlast,
  };
}
