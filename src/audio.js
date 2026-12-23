// Generative music box + soft UI sounds. No audio files.
let ac, master, music, delay, on = true, timer, mood = 0, step = 0, note = 4;
const SC = [[0, 2, 4, 7, 9], [0, 2, 3, 7, 10], [0, 2, 4, 7, 11]], CH = [[0, 7, 16], [-3, 4, 12], [-7, 5, 9], [-5, 7, 14]];
const hz = (n) => 349.23 * 2 ** (n / 12);
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = on ? 0.5 : 0; master.connect(ac.destination);
  music = ac.createGain(); music.gain.value = 0.55; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; music.connect(lp); lp.connect(master);
  delay = ac.createDelay(1); delay.delayTime.value = 0.42; const fb = ac.createGain(); fb.gain.value = 0.42; lp.connect(delay); delay.connect(fb); fb.connect(delay); const wet = ac.createGain(); wet.gain.value = 0.4; delay.connect(wet); wet.connect(master);
  timer = setInterval(beat, 420);
}
function tone(f, t, len, vol, type = 'sine', out = music, att = 0.006) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.05); }
function beat() {
  if (!on || !ac || document.hidden) return; const t = ac.currentTime + 0.05, s = SC[mood % 3];
  if (step % 16 === 0) CH[(step / 16) % 4].forEach((n, i) => { tone(hz(n - 12), t + i * 0.09, 7.5, 0.055, 'sine', music, 1.6); tone(hz(n - 12) * 1.004, t + i * 0.09, 7, 0.03, 'triangle', music, 2); });
  const p = step % 4 === 0 ? 0.8 : step % 2 === 0 ? 0.45 : 0.2;
  if (Math.random() < p) { note += Math.floor(Math.random() * 5) - 2; note = Math.max(0, Math.min(12, note)); const n = s[note % 5] + 12 * Math.floor(note / 5), f = hz(n + (mood ? 0 : 0)); tone(f, t, 1.9, 0.1); tone(f * 3.01, t, 0.5, 0.018); if (mood === 1) tone(f / 2, t, 1.2, 0.04, 'triangle'); }
  step++;
}
export const setSound = (v) => { on = v; if (master) master.gain.setTargetAtTime(v ? 0.5 : 0, ac.currentTime, 0.1); };
export const nextMood = () => (mood = (mood + 1) % 3);
export function sfx(k) {
  if (!ac || !on) return; const t = ac.currentTime;
  if (k === 'place') { tone(420, t, 0.16, 0.13, 'sine', master); tone(640, t + 0.05, 0.14, 0.07, 'sine', master); }
  if (k === 'pick') tone(560, t, 0.1, 0.06, 'sine', master);
  if (k === 'coin') { tone(1175, t, 0.35, 0.035, 'sine', master); tone(1568, t + 0.07, 0.5, 0.03, 'sine', master); }
  if (k === 'star') [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + i * 0.06, 0.6, 0.06, 'sine', master));
  if (k === 'open') { tone(330, t, 0.4, 0.07, 'sine', master, 0.05); tone(494, t + 0.1, 0.5, 0.06, 'sine', master, 0.05); }
  if (k === 'no') tone(196, t, 0.22, 0.09, 'triangle', master);
  if (k === 'light') tone(1320, t, 0.08, 0.04, 'triangle', master);
}
