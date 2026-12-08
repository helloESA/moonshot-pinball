// sound.js — every sound is a WebAudio synth tone. No audio files, no
// network, nothing to load. The context is created on the first user gesture
// (browsers block audio before that) and every call is guarded, so a headless
// run without audio simply stays silent.

export function createSound() {
  return { ctx: null, muted: false, master: null };
}

export function ensureAudio(sound) {
  if (sound.ctx || typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    sound.ctx = new AC();
    sound.master = sound.ctx.createGain();
    sound.master.gain.value = 0.16;
    sound.master.connect(sound.ctx.destination);
  } catch {
    sound.ctx = null;
  }
}

export function toggleMute(sound) {
  sound.muted = !sound.muted;
  return sound.muted;
}

// One synth note: oscillator + quick decay envelope.
export function tone(sound, freq, dur = 0.08, type = 'sine', vol = 1, slideTo = 0) {
  if (!sound.ctx || sound.muted) return;
  try {
    if (sound.ctx.state === 'suspended') sound.ctx.resume();
    const t = sound.ctx.currentTime;
    const osc = sound.ctx.createOscillator();
    const gain = sound.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(sound.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export function playBumper(sound) { tone(sound, 520, 0.09, 'square', 0.7, 880); }
export function playFlipper(sound) { tone(sound, 220, 0.05, 'triangle', 0.6, 330); }
export function playRollover(sound) { tone(sound, 660, 0.07, 'sine', 0.7, 990); }
export function playRamp(sound) {
  tone(sound, 440, 0.12, 'sine', 0.7, 880);
  setTimeout(() => tone(sound, 880, 0.16, 'sine', 0.7, 1320), 90);
}
export function playTarget(sound) { tone(sound, 740, 0.08, 'square', 0.6, 740); }
export function playSling(sound) { tone(sound, 180, 0.05, 'square', 0.5, 260); }
export function playSpinner(sound) { tone(sound, 990, 0.04, 'sine', 0.4, 1180); }
export function playLaunch(sound) { tone(sound, 160, 0.25, 'sawtooth', 0.5, 640); }
export function playDrain(sound) { tone(sound, 320, 0.5, 'sine', 0.8, 70); }
export function playMultiball(sound) {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(sound, f, 0.14, 'triangle', 0.7), i * 80));
}
export function playGameOver(sound) {
  [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(sound, f, 0.22, 'triangle', 0.7), i * 140));
}
