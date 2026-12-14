"use client";

import { AnimatePresence, motion, type Transition } from "framer-motion";
import { memo, type CSSProperties } from "react";
import type { Target } from "@/lib/layouts";
import { spring, springSoft } from "@/lib/tokens";

/** Squares are 20px elements scaled to size: only transform and opacity ever animate. */
const BASE = 20;

/** Corner radius in element px that *looks* the same at any scale: crisp, never an app icon. */
const radiusFor = (s: number) => (s <= 0 ? 3 : Math.min(s * 0.14, 6) / (s / BASE));

type SquareProps = { t: Target; pulse: number | null; origin: { x: number; y: number } };

function transitionFor(t: Target, pulse: number | null): Transition {
  const move = { ...spring, delay: t.d };
  return {
    x: move,
    y: move,
    scale: move,
    opacity:
      pulse !== null
        ? { duration: 1.7, repeat: Infinity, ease: "easeInOut", delay: pulse }
        : { ...springSoft, delay: t.d },
  };
}

const Square = memo(
  function Square({ t, pulse, origin }: SquareProps) {
    const animate = t.hidden
      ? { scale: 0, opacity: 0 }
      : {
          x: t.x,
          y: t.y,
          scale: t.s / BASE,
          opacity: pulse !== null ? [0.08, Math.max(0.5, t.o), 0.08] : t.o,
        };
    return (
      <motion.div
        className="sq"
        style={{ borderRadius: radiusFor(t.s) }}
        // First appearance: grow in place, so the grid visibly fills in.
        initial={{ x: t.hidden ? origin.x : t.x, y: t.hidden ? origin.y : t.y, scale: 0, opacity: 0 }}
        animate={animate}
        transition={transitionFor(t, pulse)}
      />
    );
  },
  (a, b) =>
    a.t.x === b.t.x &&
    a.t.y === b.t.y &&
    a.t.s === b.t.s &&
    a.t.o === b.t.o &&
    a.t.d === b.t.d &&
    a.t.hidden === b.t.hidden &&
    a.pulse === b.pulse,
);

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
 * The 371 squares. One persistent set of elements that every slide re-targets, so moving
 * between slides is the year physically rearranging itself.
 */
export function Field({ targets, color, pulse, reduced, scene, viewport }: FieldProps) {
  const style = { "--sq": color } as CSSProperties;
  if (!targets) return null;

  if (reduced) {
    // No flying: the old arrangement fades out as the new one fades in.
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0" style={style}>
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

  const origin = { x: viewport.w / 2, y: viewport.h / 2 };
  return (
    <div aria-hidden className="field pointer-events-none absolute inset-0" style={style}>
      {targets.map((t, i) => (
        <Square key={i} t={t} pulse={pulse?.[i] ?? null} origin={origin} />
      ))}
    </div>
  );
}
