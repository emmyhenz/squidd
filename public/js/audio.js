// All sound effects are synthesized live with the Web Audio API.
// No external audio assets are used.

let ctx = null;
let noiseBuffer = null;

function getCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    noiseBuffer = buildNoiseBuffer();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function buildNoiseBuffer() {
  const length = ctx.sampleRate * 1.0;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function unlockAudio() {
  getCtx();
}

export function playTone({ freq = 440, duration = 0.2, type = 'sine', volume = 0.3, glideTo = null }) {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime);
  if (glideTo) osc.frequency.linearRampToValueAtTime(glideTo, c.currentTime + duration);
  gain.gain.setValueAtTime(volume, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + duration);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + duration + 0.05);
}

export function playGreenLightChime() {
  playTone({ freq: 520, duration: 0.18, type: 'triangle', volume: 0.25 });
  setTimeout(() => playTone({ freq: 780, duration: 0.22, type: 'triangle', volume: 0.22 }), 120);
}

export function playRedLightAlarm() {
  const c = getCtx();
  playTone({ freq: 220, duration: 0.5, type: 'sawtooth', volume: 0.22, glideTo: 140 });
  setTimeout(() => playTone({ freq: 220, duration: 0.5, type: 'sawtooth', volume: 0.22, glideTo: 140 }), 260);
}

export function playGunshot() {
  const c = getCtx();
  const src = c.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1400;
  filter.Q.value = 0.8;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.9, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.18);
  src.connect(filter).connect(gain).connect(c.destination);
  src.start();
  src.stop(c.currentTime + 0.2);

  // low thump
  playTone({ freq: 90, duration: 0.15, type: 'sine', volume: 0.4, glideTo: 40 });
}

export function playScream() {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(900, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(180, c.currentTime + 0.5);
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.35, c.currentTime + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.55);
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1200;
  osc.connect(filter).connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 0.6);
}

export function playCountdownBeep(isFinal = false) {
  playTone({ freq: isFinal ? 880 : 440, duration: 0.18, type: 'square', volume: 0.3 });
}

export function playWinFanfare() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => playTone({ freq: f, duration: 0.3, type: 'triangle', volume: 0.25 }), i * 120);
  });
}
