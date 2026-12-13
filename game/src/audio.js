// audio.js — tiny WebAudio bleeps, synthesized, no files, no network.
// Sound only starts after the player's first click (browser autoplay rules)
// and can be muted with the speaker button or the M key.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** One short oscillator note with a quick decay envelope. */
function blip(freq, seconds, type = 'triangle', gain = 0.08, slideTo = null) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + seconds);
  amp.gain.setValueAtTime(gain, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + seconds);
  osc.connect(amp).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + seconds);
}

export const sfx = {
  playCard: () => blip(520, 0.09, 'triangle', 0.06, 760),
  hit: () => blip(160, 0.14, 'square', 0.07, 70),
  block: () => blip(300, 0.1, 'sine', 0.08, 210),
  hurt: () => blip(220, 0.18, 'sawtooth', 0.06, 110),
  burst: () => { blip(90, 0.4, 'sawtooth', 0.12, 40); blip(880, 0.25, 'square', 0.05, 220); },
  coin: () => { blip(990, 0.08, 'sine', 0.07); setTimeout(() => blip(1320, 0.12, 'sine', 0.07), 70); },
  heal: () => blip(440, 0.25, 'sine', 0.07, 660),
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'triangle', 0.08), i * 110)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'triangle', 0.08), i * 140)),
  click: () => blip(700, 0.05, 'sine', 0.04),
};
