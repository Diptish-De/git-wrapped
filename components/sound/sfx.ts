import { useSyncExternalStore } from "react";
import * as voices from "./voices";

/**
 * Sound effects at runtime. Browsers only allow audio after the visitor has touched, clicked
 * or typed, so the audio graph is built on the first such gesture and nothing plays before it.
 * Sound is on by default and can be muted (the choice is remembered on this device).
 */

const STORE_KEY = "git-wrapped:sound";
const { VOLUME } = voices;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let gestureAt = -Infinity;

/* ------------------------------------------------------------------ muting */

let muted: boolean | null = null;
const listeners = new Set<() => void>();

function isMuted() {
  if (muted === null) {
    try {
      muted = localStorage.getItem(STORE_KEY) === "off";
    } catch {
      muted = false;
    }
  }
  return muted;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(STORE_KEY, next ? "off" : "on");
  } catch {}
  if (ctx && master) {
    // Fade out (no click mid-sound); come back at once, since nothing is playing while muted.
    const g = master.gain;
    g.cancelScheduledValues(ctx.currentTime);
    if (next) g.setTargetAtTime(0, ctx.currentTime, 0.015);
    else g.setValueAtTime(VOLUME, ctx.currentTime);
  }
  listeners.forEach((l) => l());
  if (!next) sfx.blip();
}

export const toggleMuted = () => setMuted(!isMuted());

/** Whether sound is muted. The server (and hydration) assume it isn't. */
export function useMuted() {
  return useSyncExternalStore(subscribe, isMuted, () => false);
}

/* ------------------------------------------------------------------ the graph */

function unlock() {
  gestureAt = performance.now();
  if (!ctx) {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: "interactive" });
    master = voices.output(ctx, isMuted() ? 0 : VOLUME);
    noise = voices.whiteNoise(ctx);
  }
  if (ctx.state === "suspended") void ctx.resume();
}

if (typeof window !== "undefined") {
  for (const type of ["pointerdown", "pointerup", "touchend", "keydown", "click"]) {
    window.addEventListener(type, unlock, { capture: true, passive: true });
  }
}

/** Run a voice now, if sound is on and the browser has let us start. */
function play(voice: (v: voices.Voice) => void, out?: AudioNode) {
  if (!ctx || !master || !noise || isMuted()) return;
  // A context still waiting for permission would save sounds up and play them all at once.
  if (ctx.state !== "running" && performance.now() - gestureAt > 300) return;
  voice({ c: ctx, out: out ?? master, noise, t: ctx.currentTime + 0.005 });
}

const lastAt = new Map<string, number>();
/** At most one of `key` every `ms`, so fast repeats (count-ups, scrambles) stay a patter. */
function spaced(key: string, ms: number) {
  const now = performance.now();
  if (now - (lastAt.get(key) ?? -Infinity) < ms) return false;
  lastAt.set(key, now);
  return true;
}

export const sfx = {
  step(i: number, forward: boolean) {
    play((v) => voices.step(v, i, forward));
  },
  tick(progress: number) {
    if (spaced("tick", 45)) play((v) => voices.tick(v, progress));
  },
  ding() {
    play(voices.ding);
  },
  /** Starts a drumroll of `ms`; call the result to cut it short. */
  drumroll(ms: number): () => void {
    if (!ctx || !master || isMuted() || ctx.state !== "running") return () => {};
    const c = ctx;
    const bus = c.createGain();
    bus.connect(master);
    play((v) => voices.drumroll(v, ms / 1000), bus);
    return () => {
      bus.gain.setTargetAtTime(0, c.currentTime, 0.02);
      window.setTimeout(() => bus.disconnect(), 400);
    };
  },
  tada() {
    play(voices.tada);
  },
  flick() {
    if (spaced("flick", 50)) play(voices.flick);
  },
  key(length: number, grew: boolean) {
    if (spaced("key", 30)) play((v) => voices.key(v, length, grew));
  },
  launch() {
    play(voices.launch);
  },
  uhoh() {
    play(voices.uhoh);
  },
  chime() {
    play(voices.chime);
  },
  blip() {
    play(voices.blip);
  },
  arrive() {
    play(voices.arrive);
  },
};
