/**
 * Procedural Web Audio Sci-Fi Battle & Planet-Buster Sound Synthesizer (Zero external audio files!)
 * Generates:
 * - Starship reactor sub-bass drone
 * - Background fleet skirmish laser/railgun pops
 * - Hydraulic claw unfolding servo sweep
 * - Rising Dyson star core charge whine
 * - Stellar super-cannon hyper-beam roar
 * - Cataclysmic Planetary Core Detonation ("滅星") seismic sub-drop & shockwave boom!
 */

export function createSciFiSoundEngine() {
  let ctx = null;
  let enabled = false;
  let droneGain = null;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();

      droneGain = ctx.createGain();
      droneGain.gain.value = 0.0;
      droneGain.connect(ctx.destination);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 44;

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.value = 66;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 130;

      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(droneGain);
      osc1.start();
      osc2.start();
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
    droneGain.gain.setTargetAtTime(enabled ? 0.08 : 0.0, now, 0.25);
    return enabled;
  }

  function playSkirmishPew(isTerran = false) {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isTerran ? 'sawtooth' : 'triangle';
    const f0 = isTerran ? 760 + Math.random() * 240 : 520 + Math.random() * 180;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
    g.gain.setValueAtTime(0.022, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.15);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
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
    gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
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
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + durationSec);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.15, now + durationSec * 0.85);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.1);
  }

  function playCannonBlast() {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.8);
    subGain.gain.setValueAtTime(0.34, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 2.15);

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
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  function playPlanetShatterBoom() {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;

    // Massive seismic planetary core explosion!
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(18, now + 2.8);
    subG.gain.setValueAtTime(0.45, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 3.0);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 3.05);

    const bufLen = Math.floor(ctx.sampleRate * 2.9);
    const nBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = nBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 1.25));
    }
    const src = ctx.createBufferSource();
    src.buffer = nBuf;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(480, now);
    lp.frequency.exponentialRampToValueAtTime(65, now + 2.7);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.38, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 2.85);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(ctx.destination);
    src.start(now);
  }

  return {
    isEnabled: () => enabled,
    toggle,
    playSkirmishPew,
    playTransformClank,
    playChargeUp,
    playCannonBlast,
    playPlanetShatterBoom,
  };
}
