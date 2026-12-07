/**
 * Generates the in-repo audio files (no external assets):
 *  - public/sounds/alert.wav    short, pleasant two-note chime for the parent alert
 *  - public/sounds/voice-1..3.wav  soft placeholder tones for the demo voice clips
 *    (the UI shows the transcript and asks the parent to re-record)
 *   node --experimental-strip-types scripts/sounds.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;

function wav(samples: Float32Array): Buffer {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.max(-1, Math.min(1, s)) * 32767, i * 2));
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** A bell-like note: sine + soft overtone, exponential decay. */
function note(out: Float32Array, start: number, freq: number, dur: number, vol: number) {
  const s0 = Math.floor(start * RATE);
  const n = Math.floor(dur * RATE);
  for (let i = 0; i < n && s0 + i < out.length; i++) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.012);
    const env = attack * Math.exp(-t * 4.2);
    out[s0 + i] += vol * env * (Math.sin(2 * Math.PI * freq * t) + 0.25 * Math.sin(2 * Math.PI * freq * 2 * t));
  }
}

/** A gentle hum with slow tremolo — a "calm" placeholder for a voice clip. */
function hum(seconds: number, base: number, notes: number[]): Float32Array {
  const out = new Float32Array(Math.floor(seconds * RATE));
  const seg = seconds / notes.length;
  notes.forEach((semi, k) => {
    const f = base * Math.pow(2, semi / 12);
    const s0 = Math.floor(k * seg * RATE);
    const n = Math.floor(seg * RATE);
    for (let i = 0; i < n; i++) {
      const t = i / RATE;
      const env = Math.sin((Math.PI * i) / n) ** 1.5;
      const trem = 0.85 + 0.15 * Math.sin(2 * Math.PI * 4.5 * t);
      out[s0 + i] += 0.28 * env * trem * (Math.sin(2 * Math.PI * f * t) + 0.18 * Math.sin(2 * Math.PI * f * 2 * t));
    }
  });
  return out;
}

mkdirSync('public/sounds', { recursive: true });

const alert = new Float32Array(Math.floor(1.3 * RATE));
note(alert, 0, 659.25, 1.0, 0.35); // E5
note(alert, 0.18, 880.0, 1.1, 0.3); // A5
writeFileSync('public/sounds/alert.wav', wav(alert));

writeFileSync('public/sounds/voice-1.wav', wav(hum(3.2, 262, [0, 4, 7, 4])));
writeFileSync('public/sounds/voice-2.wav', wav(hum(4.0, 247, [0, 2, 4, 2, 0])));
writeFileSync('public/sounds/voice-3.wav', wav(hum(2.8, 277, [4, 2, 0])));
console.log('sounds written');
