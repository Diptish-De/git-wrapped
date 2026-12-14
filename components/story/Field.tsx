"use client";

import { AnimatePresence, cubicBezier, interpolate, motion, spring as springCurve, useAnimationFrame } from "framer-motion";
import { useEffect, useRef, type CSSProperties } from "react";
import type { Target } from "@/lib/layouts";
import { spring, springSoft } from "@/lib/tokens";

/** Squares in the reduced-motion view are 20px elements scaled to size. */
const BASE = 20;

/** Corner radius in screen px: crisp at any size, never an app icon. */
const cornerFor = (s: number) => Math.min(s * 0.14, 6);

/** The same corner as an element radius, before the element is scaled to `s`. */
const radiusFor = (s: number) => (s <= 0 ? 3 : cornerFor(s) / (s / BASE));

type FieldProps = {
  targets: Target[] | null;
  color: string;
  /** Per-square pulse delays while loading; null when settled. */
  pulse?: (number | null)[] | null;
  reduced: boolean;
  /** Changes on every slide: reduced motion crossfades between scenes on it. */
  scene: string;
  viewport: { w: number; h: number };
};

/**
 * The 371 squares. One persistent set that every slide re-targets, so moving between slides
 * is the year physically rearranging itself.
 */
export function Field({ targets, color, pulse, reduced, scene, viewport }: FieldProps) {
  if (!targets) return null;

  if (reduced) {
    // No flying: the old arrangement fades out as the new one fades in.
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ "--sq": color } as CSSProperties}>
        <AnimatePresence initial={false}>
          <motion.div
            key={scene}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: "easeOut" }}
          >
            {targets.map((t, i) =>
              t.hidden ? null : (
                <div
                  key={i}
                  className="sq"
                  style={{
                    transform: `translate(${t.x}px, ${t.y}px) scale(${t.s / BASE})`,
                    opacity: t.o,
                    borderRadius: radiusFor(t.s),
                  }}
                />
              ),
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  return <CanvasField targets={targets} color={color} pulse={pulse ?? null} viewport={viewport} />;
}

/* --------------------------------------------------------------- moving field */

/**
 * A spring from 0 to 1 sampled once into a table, so playing it for 371 squares is a lookup.
 * Same stiffness and damping as everything else: framer-motion's own spring maths.
 */
function sampleSpring(opts: { stiffness: number; damping: number }) {
  const gen = springCurve({ keyframes: [0, 1], ...opts });
  const step = 1000 / 120;
  const table: number[] = [];
  for (let t = 0; ; t += step) {
    const { value, done } = gen.next(t);
    table.push(value);
    if (done || t > 4000) break;
  }
  table[table.length - 1] = 1;
  const duration = (table.length - 1) * step;
  const at = (ms: number) => {
    if (ms <= 0) return 0;
    if (ms >= duration) return 1;
    const f = ms / step;
    const i = Math.floor(f);
    return table[i] + (table[i + 1] - table[i]) * (f - i);
  };
  return { at, duration };
}

const MOVE = sampleSpring(spring);
const FADE = sampleSpring(springSoft);
const PULSE_MS = 1700;
const COLOR_MS = 520;
const colorEase = cubicBezier(0.2, 0.8, 0.2, 1);
const easeInOut = cubicBezier(0.42, 0, 0.58, 1);
const canRoundRect = typeof Path2D !== "undefined" && "roundRect" in Path2D.prototype;

/** Per-square motion state in flat arrays: from → to, starting at `start` (ms). */
type Sim = {
  n: number;
  from: Float32Array; // x, y, s, o per square
  to: Float32Array;
  start: Float64Array;
  pulseAt: Float64Array; // NaN when not pulsing
  peak: Float32Array; // pulse brightness
  seen: Uint8Array; // has had a target yet
  busyUntil: number;
  pulsing: boolean;
  color: { from: string; to: string; start: number; mix: (p: number) => string };
  dirty: boolean;
};

function createSim(n: number): Sim {
  return {
    n,
    from: new Float32Array(n * 4),
    to: new Float32Array(n * 4),
    start: new Float64Array(n),
    pulseAt: new Float64Array(n).fill(NaN),
    peak: new Float32Array(n),
    seen: new Uint8Array(n),
    busyUntil: 0,
    pulsing: false,
    color: { from: "", to: "", start: 0, mix: () => "" },
    dirty: true,
  };
}

/** Reused for every sample: one field draws at a time. */
const SCRATCH = new Float32Array(4);

/** Where square `i` is at time `now`: writes x, y, s, o into `out`. */
function sample(sim: Sim, i: number, now: number, out: Float32Array) {
  const k = i * 4;
  const t = now - sim.start[i];
  const p = MOVE.at(t);
  out[0] = sim.from[k] + (sim.to[k] - sim.from[k]) * p;
  out[1] = sim.from[k + 1] + (sim.to[k + 1] - sim.from[k + 1]) * p;
  out[2] = Math.max(0, sim.from[k + 2] + (sim.to[k + 2] - sim.from[k + 2]) * p);
  const pulseAt = sim.pulseAt[i];
  if (!Number.isNaN(pulseAt)) {
    // Loading: breathe from dim to bright and back, in a wave across the grid.
    if (now < pulseAt) out[3] = sim.from[k + 3];
    else {
      const f = ((now - pulseAt) % PULSE_MS) / PULSE_MS;
      const u = f < 0.5 ? f * 2 : (1 - f) * 2;
      out[3] = 0.08 + (sim.peak[i] - 0.08) * easeInOut(u);
    }
  } else {
    const q = FADE.at(t);
    out[3] = Math.min(1, Math.max(0, sim.from[k + 3] + (sim.to[k + 3] - sim.from[k + 3]) * q));
  }
}

function retarget(sim: Sim, targets: Target[], pulse: (number | null)[] | null, origin: { x: number; y: number }) {
  const now = performance.now();
  const cur = new Float32Array(4);
  let until = now;
  for (let i = 0; i < sim.n; i++) {
    const t = targets[i];
    const k = i * 4;
    if (!sim.seen[i]) {
      // First appearance grows in place; a square hidden at first will later fly in from the middle.
      sim.seen[i] = 1;
      const x = t.hidden ? origin.x : t.x;
      const y = t.hidden ? origin.y : t.y;
      cur.set([x, y, 0, 0]);
    } else sample(sim, i, now, cur);
    sim.from.set(cur, k);
    if (t.hidden) sim.to.set([cur[0], cur[1], 0, 0], k);
    else sim.to.set([t.x, t.y, t.s, t.o], k);
    sim.start[i] = now + t.d * 1000;
    const p = pulse?.[i] ?? null;
    sim.pulseAt[i] = p === null || t.hidden ? NaN : now + p * 1000;
    sim.peak[i] = Math.max(0.5, t.o);
    until = Math.max(until, sim.start[i] + FADE.duration);
  }
  sim.busyUntil = until;
  sim.pulsing = !!pulse;
  sim.dirty = true;
}

/**
 * The squares drawn on one canvas. Each slide hands every square a target and a delay; each
 * frame plays the shared spring for all of them in one draw. No per-square elements, so no
 * style recalculation or layers to manage: smooth on slow phones too.
 */
function CanvasField({
  targets,
  color,
  pulse,
  viewport,
}: {
  targets: Target[];
  color: string;
  pulse: (number | null)[] | null;
  viewport: { w: number; h: number };
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Mutable motion state, made on first use: effects re-target it, frames read it.
  const sim = useRef<Sim | null>(null);
  const n = targets.length;

  useEffect(() => {
    const s = (sim.current ??= createSim(n));
    retarget(s, targets, pulse, { x: viewport.w / 2, y: viewport.h / 2 });
  }, [n, targets, pulse, viewport.w, viewport.h]);

  useEffect(() => {
    const s = (sim.current ??= createSim(n));
    if (s.color.to === color) return;
    const now = performance.now();
    // The first colour is just set; later ones blend over from whatever is showing.
    const from = s.color.to ? s.color.mix(colorEase(Math.min(1, (now - s.color.start) / COLOR_MS))) : color;
    s.color = { from, to: color, start: now, mix: interpolate([0, 1], [from, color]) };
    s.dirty = true;
  }, [n, color]);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    el.width = Math.round(viewport.w * dpr);
    el.height = Math.round(viewport.h * dpr);
    el.getContext("2d")?.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (sim.current) sim.current.dirty = true;
  }, [viewport.w, viewport.h]);

  useAnimationFrame(() => {
    const s = sim.current;
    const ctx = canvas.current?.getContext("2d");
    if (!s || !ctx) return;
    const out = SCRATCH;
    const now = performance.now();
    const colorP = Math.min(1, (now - s.color.start) / COLOR_MS);
    if (!s.dirty && !s.pulsing && now > s.busyUntil && colorP >= 1) return;
    s.dirty = false;

    ctx.clearRect(0, 0, viewport.w, viewport.h);
    ctx.fillStyle = colorP >= 1 ? s.color.to : s.color.mix(colorEase(colorP));
    // One path per opacity level, so the whole field is a handful of fills.
    const levels = new Map<number, Path2D>();
    for (let i = 0; i < s.n; i++) {
      sample(s, i, now, out);
      const [x, y, size, o] = out;
      if (size < 0.25 || o < 0.01) continue;
      const level = Math.round(o * 64);
      let path = levels.get(level);
      if (!path) levels.set(level, (path = new Path2D()));
      if (canRoundRect) path.roundRect(x, y, size, size, cornerFor(size));
      else path.rect(x, y, size, size);
    }
    for (const [level, path] of levels) {
      ctx.globalAlpha = level / 64;
      ctx.fill(path);
    }
    ctx.globalAlpha = 1;
  });

  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{ width: viewport.w, height: viewport.h }}
    />
  );
}
