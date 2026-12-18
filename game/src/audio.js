// Tiny synthesized sound effects with WebAudio — no audio files, no network.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone(freq, dur, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  play()    { tone(420, 0.14, "triangle", 0.09, 640); },
  draw()    { tone(700, 0.08, "sine", 0.05, 900); },
  attack()  { tone(180, 0.16, "sawtooth", 0.07, 70); },
  hurt()    { tone(140, 0.2, "square", 0.06, 90); },
  heal()    { tone(520, 0.22, "sine", 0.07, 780); },
  spell()   { tone(880, 0.25, "triangle", 0.08, 320); },
  resonance() { tone(660, 0.18, "sine", 0.08); tone(990, 0.24, "sine", 0.08, null, 0.09); },
  death()   { tone(300, 0.35, "triangle", 0.09, 60); },
  turn()    { tone(500, 0.1, "sine", 0.05, 600); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.32, "triangle", 0.1, null, i * 0.13)); },
  defeat()  { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.1, null, i * 0.16)); },
  select()  { tone(600, 0.06, "sine", 0.04); },
  error()   { tone(160, 0.14, "square", 0.05); },
};
