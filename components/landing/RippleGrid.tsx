"use client";

import { useAnimationFrame } from "framer-motion";
import { useReducedMotion } from "../useReducedMotion";
import { useCallback, useEffect, useImperativeHandle, useRef, type Ref } from "react";

export type RippleHandle = {
  /** Send a ripple out from a viewport point. Strength ~0.3 (delete) to 1.5 (submit). */
  ripple: (x: number, y: number, strength?: number) => void;
};

type Cell = { x: number; y: number; base: number; phase: number; twinkle: boolean };
type Ripple = { x: number; y: number; t0: number; strength: number };

const SPEED = 820; // px / s
const BAND = 70; // ring thickness, px
const LIFE = 1.9; // s

function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A full-bleed field of contribution squares, drawn on one canvas so a few thousand of them
 * stay cheap. Stacked in bands of seven rows, like a wall of calendars.
 */
export function RippleGrid({ color, ref }: { color: string; ref?: Ref<RippleHandle> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cells = useRef<Cell[]>([]);
  const ripples = useRef<Ripple[]>([]);
  const size = useRef({ w: 0, h: 0, cell: 20, sq: 15, dpr: 1 });
  const reduced = useReducedMotion();
  const dirty = useRef(true);

  const layout = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cell = w < 640 ? 19 : 26;
    const sq = Math.round(cell * 0.78);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    size.current = { w, h, cell, sq, dpr };

    const rand = seeded(2026);
    const cols = Math.ceil(w / cell) + 1;
    const out: Cell[] = [];
    // Bands of 7 rows with a one-cell gap between them.
    const bandH = cell * 8;
    const bands = Math.ceil(h / bandH) + 1;
    const offsetX = -((cols * cell - w) / 2);
    for (let b = 0; b < bands; b++) {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < cols; c++) {
          const roll = rand();
          // Mostly quiet, a few busy days — like a real year.
          const base = roll < 0.5 ? 0.05 : roll < 0.76 ? 0.09 : roll < 0.91 ? 0.14 : roll < 0.98 ? 0.2 : 0.28;
          out.push({
            x: offsetX + c * cell,
            y: b * bandH + r * cell + cell * 0.5,
            base,
            phase: rand() * Math.PI * 2,
            twinkle: rand() < 0.12,
          });
        }
      }
    }
    cells.current = out;
    dirty.current = true;
  }, []);

  useEffect(() => {
    layout();
    window.addEventListener("resize", layout);
    return () => window.removeEventListener("resize", layout);
  }, [layout]);

  useImperativeHandle(
    ref,
    () => ({
      ripple(x, y, strength = 1) {
        if (reduced) return;
        ripples.current.push({ x, y, t0: performance.now() / 1000, strength });
        if (ripples.current.length > 14) ripples.current.shift();
      },
    }),
    [reduced],
  );

  useAnimationFrame((time) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const now = time / 1000;
    const wall = performance.now() / 1000;
    ripples.current = ripples.current.filter((r) => wall - r.t0 < LIFE);
    const active = ripples.current;

    // With reduced motion, or nothing moving, only redraw when the layout changed.
    if (reduced && !dirty.current) return;
    dirty.current = false;

    const { w, h, sq, dpr } = size.current;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;

    for (const c of cells.current) {
      if (c.y > h + sq || c.y < -sq) continue;
      let a = c.base;
      if (!reduced && c.twinkle) a += 0.04 * Math.sin(now * 0.9 + c.phase);

      let boost = 0;
      for (const r of active) {
        const t = wall - r.t0;
        const radius = t * SPEED;
        const d = Math.hypot(c.x + sq / 2 - r.x, c.y + sq / 2 - r.y);
        const u = (d - radius) / BAND;
        boost += r.strength * Math.exp(-u * u) * (1 - t / LIFE);
      }
      boost = Math.min(boost, 1.2);
      // The wave is mostly size, a little light: text on top has to stay readable.
      a = Math.min(0.42, a + boost * 0.2);
      const s = sq * (1 + boost * 0.38);
      const o = (s - sq) / 2;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillRect(c.x - o, c.y - o, s, s);
    }
    ctx.globalAlpha = 1;
  });

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 h-full w-full" />;
}
