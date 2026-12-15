// Twin Lanterns — synthesized sound. No audio files: every cue is a few
// oscillators shaped by an envelope, created lazily on the first user
// gesture so browser autoplay rules are respected.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.16, slideTo = null) {
  const ac = ensure();
  if (!ac || muted) return;
  const t0 = ac.currentTime + at;
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export function playCue(name) {
  if (muted) return;
  switch (name) {
    case 'find': // a warm two-note chime, like a lantern being lit
      tone(880, 0, 0.28, 'sine', 0.18);
      tone(1318.5, 0.09, 0.36, 'sine', 0.15);
      tone(1760, 0.18, 0.3, 'triangle', 0.07);
      break;
    case 'miss':
      tone(196, 0, 0.22, 'triangle', 0.14, 147);
      break;
    case 'hint':
      tone(1046.5, 0, 0.2, 'sine', 0.12);
      tone(1046.5, 0.22, 0.2, 'sine', 0.12);
      tone(1568, 0.44, 0.34, 'sine', 0.12);
      break;
    case 'tick':
      tone(1174.7, 0, 0.07, 'square', 0.045);
      break;
    case 'clear': // little festival arpeggio
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.11, 0.5, 'triangle', 0.14));
      tone(2093, 0.58, 0.7, 'sine', 0.08);
      break;
    case 'over':
      [392, 329.63, 261.63].forEach((f, i) => tone(f, i * 0.2, 0.5, 'sine', 0.13));
      break;
    default:
      break;
  }
}
