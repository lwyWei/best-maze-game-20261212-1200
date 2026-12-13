// sound-synth.js — every sound is synthesized with WebAudio: soft footsteps,
// wall bumps, the star-key chime, the unlocking door and the escape fanfare.
// No audio files, nothing loaded from the network.

let audioContext = null;
let muted = false;

export function setSoundMuted(value) {
  muted = value;
  return muted;
}

export function soundIsMuted() {
  return muted;
}

function ensureAudio() {
  if (muted) return null;
  if (!audioContext) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    audioContext = new AudioCtor();
  }
  if (audioContext.state === 'suspended') audioContext.resume();
  return audioContext;
}

// One short synthesized tone with a soft envelope.
function playTone(frequency, seconds, type, volume, delaySeconds, slideTo) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const start = ctx.currentTime + (delaySeconds || 0);
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type || 'sine';
  oscillator.frequency.setValueAtTime(frequency, start);
  if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume || 0.12, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + seconds + 0.05);
}

export function playFootstepSound() {
  playTone(150 + Math.random() * 40, 0.07, 'triangle', 0.035, 0, 90);
}

export function playWallBumpSound() {
  playTone(82, 0.13, 'sine', 0.16, 0, 55);
}

export function playStarKeySound() {
  playTone(988, 0.16, 'sine', 0.14, 0);
  playTone(1319, 0.22, 'sine', 0.14, 0.09);
  playTone(1760, 0.3, 'sine', 0.11, 0.18);
}

export function playOilFlaskSound() {
  playTone(520, 0.14, 'triangle', 0.12, 0, 780);
  playTone(1040, 0.18, 'sine', 0.08, 0.1);
}

export function playLockedDoorSound() {
  playTone(220, 0.16, 'square', 0.05, 0);
  playTone(185, 0.22, 'square', 0.05, 0.14);
}

export function playUnlockDoorSound() {
  playTone(659, 0.16, 'triangle', 0.13, 0);
  playTone(880, 0.24, 'triangle', 0.13, 0.12);
}

export function playEscapeFanfareSound() {
  const notes = [523, 659, 784, 1047, 784, 1047];
  notes.forEach((frequency, index) => {
    playTone(frequency, 0.34, 'triangle', 0.15, index * 0.13);
  });
  playTone(1319, 0.7, 'sine', 0.12, notes.length * 0.13);
}

export function playLowOilSound() {
  playTone(440, 0.18, 'sine', 0.09, 0, 392);
  playTone(440, 0.18, 'sine', 0.09, 0.24, 392);
}

export function playStartSound() {
  playTone(392, 0.16, 'triangle', 0.12, 0);
  playTone(587, 0.26, 'triangle', 0.12, 0.11);
}
