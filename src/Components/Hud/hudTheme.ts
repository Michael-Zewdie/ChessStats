import type { TimeClass } from '../../lib/services/HudService';

export const CLASS_COLOR: Record<TimeClass, string> = {
  rapid: '#22e1ff',
  blitz: '#b388ff',
  bullet: '#ff4d6d',
  daily: '#34f5a4',
};

/** Ratings are drawn as a share of this on the reactor rings. */
export const RATING_SCALE = 3000;

export const fmt = (n: number) => n.toLocaleString('en-US');
export const pad = (n: number, width = 4) => String(Math.max(0, Math.round(n))).padStart(width, '0');

// ---------- Optional interface sounds (off by default) ----------

const SFX_KEY = 'chessstats:hud-sfx';
let audio: AudioContext | null = null;

export function sfxEnabled(): boolean {
  try {
    return localStorage.getItem(SFX_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSfxEnabled(on: boolean): void {
  try {
    localStorage.setItem(SFX_KEY, on ? '1' : '0');
  } catch {
    // Private mode: the setting just isn't remembered.
  }
}

/** A short synthesized blip. Silent unless the visitor turned sounds on. */
export function blip(freq = 880, duration = 0.06): void {
  if (!sfxEnabled()) return;
  try {
    audio ??= new AudioContext();
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.6, t + duration);
    gain.gain.setValueAtTime(0.05, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
  } catch {
    // No audio available.
  }
}

/** A tiny vibration on phones that support it (Android; iOS Safari ignores it). */
export function buzz(ms = 8): void {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // Not supported.
  }
}
