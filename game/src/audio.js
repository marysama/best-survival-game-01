// Tiny WebAudio sound effects: oscillators only, no audio files, no network.
let ctx = null;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, gain, slideTo) {
  const ac = ensureAudio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(g).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

/** Named one-shot sounds used by the game. */
export function playSound(name) {
  if (name === 'chop') blip(220, 0.09, 'square', 0.05, 120);
  else if (name === 'hit') blip(330, 0.1, 'sawtooth', 0.06, 90);
  else if (name === 'bite') blip(140, 0.18, 'sawtooth', 0.09, 60);
  else if (name === 'eat') { blip(520, 0.08, 'sine', 0.06); setTimeout(() => blip(660, 0.1, 'sine', 0.06), 90); }
  else if (name === 'heal') blip(440, 0.25, 'sine', 0.05, 880);
  else if (name === 'build') { blip(180, 0.08, 'triangle', 0.07); setTimeout(() => blip(270, 0.12, 'triangle', 0.07), 90); }
  else if (name === 'cook') blip(300, 0.3, 'sine', 0.05, 520);
  else if (name === 'howl') blip(700, 0.5, 'sine', 0.04, 320);
}
