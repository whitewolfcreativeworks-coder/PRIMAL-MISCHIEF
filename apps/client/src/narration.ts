// Spoken narration for Academy lessons. Every lesson line is recorded once with
// the same voice (Kokoro, Apache-2.0; see scripts/record-narration.py) and ships
// as narration/<key>.mp3, so every device hears the same narrator. A line with
// no recording falls back to the device's own text-to-speech (Web Speech API).
// Silenced by the game's mute switch and by its own toggle.
import { isMuted } from './audio';
import { NARRATION_KEYS } from './narration-manifest';
import { narrationKey, speakable } from './narration-key';

const recorded = new Set(NARRATION_KEYS);
let player: HTMLAudioElement | null = null;
const audioEl = () => (player ??= typeof Audio !== 'undefined' ? new Audio() : null);
const SILENCE = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMQAAAAAAAAAAAAAA//OEwAAAAAAAAAAAAEluZm8AAAAPAAAABwAAA2AAVVVVVVVVVVVVVVVVVVVxcXFxcXFxcXFxcXFxcY6Ojo6Ojo6Ojo6Ojo6Oqqqqqqqqqqqqqqqqqqqqx8fHx8fHx8fHx8fHx8fj4+Pj4+Pj4+Pj4+Pj4///////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQEIAAAAAAAAANgmVBi7QAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//NExAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExFMAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKYAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMu//NExKwAAANIAAAAADEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NExKwAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';

const KEY = 'pm.narration';
let enabled = (() => { try { return localStorage.getItem(KEY) !== '0'; } catch { return true; } })();
let unlocked = false;
let voice: SpeechSynthesisVoice | null = null;

const synth = (): SpeechSynthesis | null => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
export const narrationSupported = () => !!synth();

/** Prefer a natural English voice: enhanced/premium system voices first, then well-known names. */
function pickVoice(): SpeechSynthesisVoice | null {
  const s = synth(); if (!s) return null;
  const all = s.getVoices().filter((v) => /^en(-|_|$)/i.test(v.lang));
  if (!all.length) return null;
  const score = (v: SpeechSynthesisVoice) =>
    (/premium|enhanced|natural|neural/i.test(v.name) ? 40 : 0) +
    (/Samantha|Daniel|Karen|Moira|Serena|Arthur|Ava|Allison|Google UK English|Google US English|Aria|Jenny|Libby/i.test(v.name) ? 20 : 0) +
    (/en-(GB|US)/i.test(v.lang) ? 5 : 0) + (v.localService ? 2 : 0) -
    (/Fred|Albert|Bad News|Bells|Boing|Bubbles|Cellos|Jester|Organ|Trinoids|Whisper|Zarvox|Superstar|Wobble|Junior|Ralph|Kathy/i.test(v.name) ? 100 : 0);
  return [...all].sort((a, b) => score(b) - score(a))[0] ?? null;
}
if (synth()) {
  voice = pickVoice();
  synth()!.addEventListener?.('voiceschanged', () => { voice = pickVoice(); });
}

/** iOS only lets audio and speech start from a tap: call this from the first tap on any button. */
export function unlockNarration() {
  if (unlocked) return;
  unlocked = true;
  const a = audioEl();
  if (a) { try { a.src = SILENCE; void a.play().then(() => a.pause()).catch(() => {}); } catch { /* ignore */ } }
  const s = synth();
  if (s) { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; s.speak(u); } catch { /* ignore */ } }
}

export function isNarrationOn() { return enabled; }
export function setNarration(on: boolean) {
  enabled = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage unavailable */ }
  if (!on) stopNarration();
}

export function stopNarration() {
  try { synth()?.cancel(); } catch { /* ignore */ }
  try { if (player) { player.pause(); } } catch { /* ignore */ }
}

/** Read a lesson line aloud (replacing anything still being read): the recording if there is one. */
export function narrate(text: string, force = false) {
  if ((!enabled && !force) || isMuted()) return;
  stopNarration();
  const key = narrationKey(text);
  const a = audioEl();
  if (a && recorded.has(key)) {
    a.src = `${import.meta.env.BASE_URL ?? './'}narration/${key}.mp3`;
    a.volume = 1;
    void a.play().catch(() => speak(text));
    return;
  }
  speak(text);
}

function speak(text: string) {
  const s = synth();
  if (!s) return;
  try {
    s.cancel();
    text = speakable(text);
    // Speak sentence by sentence: long utterances can stall on iOS Safari.
    for (const part of text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]*\s*/g) ?? [text]) {
      const u = new SpeechSynthesisUtterance(part.trim());
      if (voice) u.voice = voice;
      u.lang = voice?.lang ?? 'en-GB';
      u.rate = 0.97; u.pitch = 1; u.volume = 1;
      s.speak(u);
    }
  } catch { /* speech unavailable */ }
}
