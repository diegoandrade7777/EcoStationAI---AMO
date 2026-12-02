import { useSyncExternalStore } from "react";

export type SoundType = "success" | "lavaseca" | "alert" | "click";

const STORAGE_KEY = "ecostation:sound";
const listeners = new Set<() => void>();
let audioCtx: AudioContext | null = null;

function readEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "false";
  } catch {
    return true;
  }
}

let soundEnabled = readEnabled();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getSoundEnabled(): boolean {
  return soundEnabled;
}

export function setSoundEnabled(next: boolean): void {
  soundEnabled = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignora bloqueio de armazenamento
    }
  }
  emit();
}

export function toggleSoundEnabled(): boolean {
  const next = !soundEnabled;
  setSoundEnabled(next);
  if (next) playSound("click");
  return next;
}

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => soundEnabled,
    () => true,
  );
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === "suspended") {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function tone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  wave: OscillatorType = "sine",
  gainPeak = 0.14,
) {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playSound(type: SoundType): void {
  if (!soundEnabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    if (type === "success") {
      tone(ctx, 523.25, 0, 0.13, "sine", 0.15); // C5
      tone(ctx, 783.99, 0.1, 0.24, "sine", 0.16); // G5
    } else if (type === "lavaseca") {
      tone(ctx, 329.63, 0, 0.13, "triangle", 0.15); // E4
      tone(ctx, 440.0, 0.1, 0.24, "triangle", 0.16); // A4
    } else if (type === "alert") {
      tone(ctx, 220.0, 0, 0.26, "triangle", 0.17); // A3
    } else {
      tone(ctx, 261.63, 0, 0.05, "sine", 0.1); // C4
    }
  } catch {
    // Falha silenciosa se o navegador bloquear áudio antes de interação
  }
}
