// Zero-dependency Web Audio API SFX engine + safe TTS roast announcer.

let audioCtx = null;

function ensureContext() {
  try {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function tone(ctx, freq, startOffset, duration, type = 'triangle', gainPeak = 0.14, freqEnd = null) {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playSlotTick(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    tone(ctx, 540 + Math.random() * 140, 0, 0.045, 'square', 0.06, 360);
  } catch { /* ignore */ }
}

export function playWinnerDing(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    tone(ctx, 523.25, 0, 0.22, 'triangle', 0.18);
    tone(ctx, 659.25, 0.08, 0.24, 'triangle', 0.18);
    tone(ctx, 783.99, 0.16, 0.34, 'triangle', 0.2);
    tone(ctx, 1046.5, 0.24, 0.5, 'sine', 0.16);
  } catch { /* ignore */ }
}

export function playSleighFanfare(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    // Festive jingle burst
    const notes = [659.25, 659.25, 659.25, 783.99, 1046.5];
    const times = [0, 0.11, 0.22, 0.34, 0.44];
    notes.forEach((n, i) => tone(ctx, n, times[i], i === 4 ? 0.45 : 0.1, 'triangle', 0.14));
    // Metallic shimmer
    for (let i = 0; i < 6; i++) {
      tone(ctx, 2600 + i * 280, i * 0.06, 0.12, 'sine', 0.035);
    }
  } catch { /* ignore */ }
}

export function playRecordScratch(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const dur = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + dur);
    filter.Q.value = 3.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.stop(ctx.currentTime + dur + 0.02);
  } catch { /* ignore */ }
}

export function playAirhorn(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const freqs = [440, 554.37, 659.25];
    freqs.forEach((f) => {
      tone(ctx, f, 0, 0.14, 'sawtooth', 0.08);
      tone(ctx, f, 0.17, 0.34, 'sawtooth', 0.09);
    });
  } catch { /* ignore */ }
}

export function playSadTrombone(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    tone(ctx, 293.66, 0, 0.28, 'sawtooth', 0.09);
    tone(ctx, 277.18, 0.3, 0.28, 'sawtooth', 0.09);
    tone(ctx, 261.63, 0.6, 0.28, 'sawtooth', 0.09);
    tone(ctx, 246.94, 0.9, 0.62, 'sawtooth', 0.1, 226);
  } catch { /* ignore */ }
}

export function playFreezeChime(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    const notes = [1318.5, 1760, 2093, 2637];
    notes.forEach((n, i) => {
      tone(ctx, n, i * 0.055, 0.42, 'sine', 0.1);
    });
  } catch { /* ignore */ }
}

export function playChaosSiren(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    tone(ctx, 420, 0, 0.25, 'sawtooth', 0.1, 980);
    tone(ctx, 980, 0.25, 0.25, 'sawtooth', 0.1, 420);
    tone(ctx, 420, 0.5, 0.28, 'sawtooth', 0.11, 1120);
  } catch { /* ignore */ }
}

export function playBuzzer(enabled = true) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  try {
    tone(ctx, 130, 0, 0.55, 'sawtooth', 0.16, 118);
    tone(ctx, 165, 0, 0.55, 'square', 0.12, 148);
  } catch { /* ignore */ }
}

export function speakRoast(text, enabled = false) {
  if (!enabled || !text) return;
  try {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
    if (!cleaned) return;
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.rate = 1.04;
    utter.pitch = 1.0;
    utter.volume = 0.95;
    window.speechSynthesis.speak(utter);
  } catch { /* ignore */ }
}
