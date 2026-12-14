// audio.js: procedural Web Audio ambiance (coastal breeze, footsteps, longboard concrete roll).
// Pure Web Audio API with zero external assets, lazy AudioContext unlock, and allocation-free update().

const STORAGE_KEY = 'cw_audio_v1';
const DEFAULT_VOLUME = 0.45;
const SEAM_SPACING_M = 3.2;

function loadSettings() {
  const settings = { muted: false, volume: DEFAULT_VOLUME };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return settings;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if (typeof parsed.muted === 'boolean') settings.muted = parsed.muted;
      if (typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)) {
        settings.volume = Math.max(0, Math.min(1, parsed.volume));
      }
    }
  } catch {
    // Ignore storage errors (private mode / quota / unavailable).
  }
  return settings;
}

function saveSettings(muted, volume) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ muted, volume }));
  } catch {
    // Ignore storage errors.
  }
}

function createPinkNoiseBuffer(ctx, seconds) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

export function createAudio() {
  const AudioCtx = typeof globalThis !== 'undefined'
    ? (globalThis.AudioContext || globalThis.webkitAudioContext)
    : null;

  const initial = loadSettings();
  let muted = initial.muted;
  let volume = initial.volume;

  let ctx = null;
  let masterGain = null;
  let breezeFilter = null;
  let breezeGain = null;
  let rainFilter = null;
  let rainGain = null;
  let rollFilter = null;
  let rollGain = null;
  let stepFilter = null;
  let stepGain = null;
  let seamGain = null;

  let breezeTime = 0;
  let rainLevel = 0;
  let seamDist = 0;
  let prevPhase = 0;
  let hasPrevPhase = false;
  let stepFlip = false;

  function applyMasterGain() {
    if (!ctx || !masterGain) return;
    const target = muted ? 0 : volume;
    masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
  }

  function initGraph() {
    ctx = new AudioCtx();
    const now = ctx.currentTime;

    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(muted ? 0 : volume, now);
    masterGain.connect(ctx.destination);

    const noiseBuffer = createPinkNoiseBuffer(ctx, 2);
    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    // Coastal breeze: gentle lowpass (~420 Hz) with slow gain/frequency sway.
    breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'lowpass';
    breezeFilter.frequency.setValueAtTime(420, now);
    breezeFilter.Q.setValueAtTime(0.7, now);

    breezeGain = ctx.createGain();
    breezeGain.gain.setValueAtTime(0.11, now);

    noiseSource.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(masterGain);

    // Longboard concrete roll: bandpassed noise (~180 Hz), gain scaled by speed.
    rollFilter = ctx.createBiquadFilter();
    rollFilter.type = 'bandpass';
    rollFilter.frequency.setValueAtTime(180, now);
    rollFilter.Q.setValueAtTime(1.4, now);

    rollGain = ctx.createGain();
    rollGain.gain.setValueAtTime(0, now);

    noiseSource.connect(rollFilter);
    rollFilter.connect(rollGain);
    rollGain.connect(masterGain);

    // Footsteps: persistent filtered noise envelope (zero per-step allocations).
    stepFilter = ctx.createBiquadFilter();
    stepFilter.type = 'bandpass';
    stepFilter.frequency.setValueAtTime(620, now);
    stepFilter.Q.setValueAtTime(1.2, now);

    stepGain = ctx.createGain();
    stepGain.gain.setValueAtTime(0, now);

    noiseSource.connect(stepFilter);
    stepFilter.connect(stepGain);
    stepGain.connect(masterGain);

    // Sidewalk-seam click: crisp short bandpass tick every ~3.2 m while riding.
    const seamFilter = ctx.createBiquadFilter();
    seamFilter.type = 'bandpass';
    seamFilter.frequency.setValueAtTime(1050, now);
    seamFilter.Q.setValueAtTime(2.4, now);

    seamGain = ctx.createGain();
    seamGain.gain.setValueAtTime(0, now);

    noiseSource.connect(seamFilter);
    seamFilter.connect(seamGain);
    seamGain.connect(masterGain);

    // Rain bed for Summer Squall weather
    rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.setValueAtTime(1600, now);
    rainFilter.Q.setValueAtTime(0.6, now);

    rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(rainLevel * 0.16, now);

    noiseSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(masterGain);

    noiseSource.start(now);
  }

  function playChimes(distanceMeters = 0) {
    unlock();
    if (!ctx || ctx.state !== 'running' || muted) return;
    const atten = Math.max(0.08, Math.min(1, 1 - Math.max(0, distanceMeters - 30) / 380));
    // Westminster Quarters melody (E4, F#4, G#4, B3)
    const notes = [329.63, 369.99, 415.30, 246.94, 329.63, 415.30, 369.99, 246.94];
    const base = ctx.currentTime + 0.04;
    notes.forEach((freq, idx) => {
      const t = base + idx * 0.62 + (idx >= 4 ? 0.35 : 0);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.14 * atten, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);
      gain.connect(masterGain);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, t);
      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2.0, t);
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.28, t);

      osc1.connect(gain);
      osc2.connect(g2);
      g2.connect(gain);
      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + 1.9);
      osc2.stop(t + 1.9);
    });
  }

  function setRain(intensity) {
    rainLevel = Math.max(0, Math.min(1, Number(intensity) || 0));
    if (ctx && rainGain) {
      rainGain.gain.setTargetAtTime(rainLevel * 0.16, ctx.currentTime, 0.2);
    }
  }

  function triggerFootstep(now, speed) {
    stepFlip = !stepFlip;
    stepFilter.frequency.setValueAtTime(stepFlip ? 640 : 570, now);
    const peak = Math.min(0.16, 0.07 + speed * 0.012);
    stepGain.gain.cancelScheduledValues(now);
    stepGain.gain.setValueAtTime(0.0001, now);
    stepGain.gain.linearRampToValueAtTime(peak, now + 0.006);
    stepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    stepGain.gain.setValueAtTime(0, now + 0.07);
  }

  function triggerSeamClick(now, speed) {
    const peak = Math.min(0.14, 0.05 + speed * 0.008);
    seamGain.gain.cancelScheduledValues(now);
    seamGain.gain.setValueAtTime(0.0001, now);
    seamGain.gain.linearRampToValueAtTime(peak, now + 0.003);
    seamGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    seamGain.gain.setValueAtTime(0, now + 0.036);
  }

  function unlock() {
    if (!AudioCtx) return;
    if (!ctx) {
      try {
        initGraph();
      } catch {
        ctx = null;
        return;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function update({ dt, speed, phase, ground, riding }) {
    if (!ctx || ctx.state !== 'running') {
      prevPhase = phase;
      hasPrevPhase = true;
      return;
    }

    const now = ctx.currentTime;
    const safeDt = dt > 0 && dt < 0.25 ? dt : 0;

    // 1. Coastal breeze slow sway
    breezeTime += safeDt;
    const sway = Math.sin(breezeTime * 0.23) * 0.55 + Math.sin(breezeTime * 0.11 + 1.3) * 0.45;
    breezeFilter.frequency.setTargetAtTime(420 + sway * 110, now, 0.08);
    breezeGain.gain.setTargetAtTime(0.11 + sway * 0.035, now, 0.08);

    // 2. Footsteps when walking/running on ground
    if (hasPrevPhase && ground && !riding && speed > 0.5) {
      const crossedZero = phase < prevPhase;
      const crossedHalf = (prevPhase < 0.5 && phase >= 0.5) || (crossedZero && phase >= 0.5);
      if (crossedZero || crossedHalf) {
        triggerFootstep(now, speed);
      }
    }
    prevPhase = phase;
    hasPrevPhase = true;

    // 3. Longboard concrete roll + sidewalk seam clicks
    if (ground && riding && speed > 0.5) {
      const rollTarget = Math.min(0.28, (speed - 0.5) * 0.022);
      rollGain.gain.setTargetAtTime(rollTarget, now, 0.06);
      rollFilter.frequency.setTargetAtTime(165 + Math.min(115, speed * 7), now, 0.06);

      seamDist += speed * safeDt;
      if (seamDist >= SEAM_SPACING_M) {
        seamDist %= SEAM_SPACING_M;
        triggerSeamClick(now, speed);
      }
    } else {
      rollGain.gain.setTargetAtTime(0, now, 0.06);
      seamDist = 0;
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    saveSettings(muted, volume);
    applyMasterGain();
  }

  function isMuted() {
    return muted;
  }

  function setVolume(nextVolume) {
    if (typeof nextVolume !== 'number' || !Number.isFinite(nextVolume)) return;
    volume = Math.max(0, Math.min(1, nextVolume));
    saveSettings(muted, volume);
    applyMasterGain();
  }

  function getVolume() {
    return volume;
  }

  function toggleMute() {
    setMuted(!muted);
    return muted;
  }

  return {
    unlock,
    update,
    playChimes,
    setRain,
    setMuted,
    isMuted,
    setVolume,
    getVolume,
    toggleMute,
  };
}
