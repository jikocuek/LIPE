import { TextToSpeech } from '@capacitor-community/text-to-speech';

let ctx, on = true, chain = Promise.resolve(), pending = 0;
export const unlockAudio = () => { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); };
export function toggleSound() { on = !on; if (!on) TextToSpeech.stop().catch(() => {}); return on; }

// Suara Petugas (Indonesia), diantre supaya tidak bertabrakan
export function speak(text) {
  if (!on || pending > 2) return Promise.resolve();
  pending++;
  const clean = String(text).replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '');
  chain = chain.then(() => on && Promise.race([
    TextToSpeech.speak({ text: clean, lang: 'id-ID', rate: 1.05, pitch: 0.9 }),
    new Promise((r) => setTimeout(r, 9000)),
  ])).catch(() => {}).finally(() => pending--);
  return chain;
}

export function sfx(kind) {
  if (!on || !ctx) return;
  const t = ctx.currentTime, g = ctx.createGain(); g.connect(ctx.destination);
  const len = kind === 'rumble' ? 1.8 : kind === 'boom' ? 0.7 : 0.35;
  g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  if (kind === 'coin') {
    const o = ctx.createOscillator(); o.type = 'square';
    o.frequency.setValueAtTime(988, t); o.frequency.setValueAtTime(1319, t + 0.08);
    o.connect(g); o.start(t); o.stop(t + len); return;
  }
  const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
  let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * 0.08) * 0.98; d[i] = v; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(g); src.start(t);
}
