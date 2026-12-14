"use client";

import { animate, motion, type Variants } from "framer-motion";
import { useReducedMotion } from "../useReducedMotion";
import { useEffect, useRef, type ReactNode } from "react";
import { num } from "@/lib/format";
import type { Label } from "@/lib/layouts";
import { countUpEase, spring } from "@/lib/tokens";

/** Story chrome (progress + controls) takes this much at the top. */
export function Frame({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`absolute inset-0 flex flex-col px-5 pt-[78px] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-12 sm:pt-[96px] sm:pb-10 ${className}`}
    >
      {children}
    </div>
  );
}

/**
 * The one orchestrated reveal per slide: squares move first (the Field handles that), then
 * each <Item> lands in order — the hero, then the copy. Nothing else fades in on its own.
 */
export function Reveal({
  children,
  delay = 0.35,
  stagger = 0.4,
  className,
}: {
  children: ReactNode;
  delay?: number;
  stagger?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const variants: Variants = {
    hidden: {},
    show: {
      transition: reduced
        ? { delayChildren: 0.1, staggerChildren: 0.08 }
        : { delayChildren: delay, staggerChildren: stagger },
    },
  };
  return (
    <motion.div className={className} variants={variants} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: { opacity: 1, y: 0, transition: spring },
};
const heroVariants: Variants = {
  hidden: { opacity: 0, y: 40, scale: 0.94 },
  show: { opacity: 1, y: 0, scale: 1, transition: spring },
};
const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.3 } },
};

type ItemTag = "div" | "p" | "h1" | "h2" | "span";

export function Item({
  as = "div",
  hero = false,
  className,
  children,
  style,
  "aria-hidden": ariaHidden,
}: {
  as?: ItemTag;
  hero?: boolean;
  className?: string;
  children: ReactNode;
  style?: React.CSSProperties;
  "aria-hidden"?: boolean;
}) {
  const reduced = useReducedMotion();
  const Tag = motion[as];
  return (
    <Tag
      className={className}
      aria-hidden={ariaHidden}
      style={{ transformOrigin: "0% 100%", ...style }}
      variants={reduced ? fadeVariants : hero ? heroVariants : itemVariants}
    >
      {children}
    </Tag>
  );
}

/**
 * Counts up to `value`, easing out with a tiny overshoot. Screen readers get the final value
 * straight away; the animated digits are hidden from them.
 */
export function CountUp({
  value,
  delay = 0.45,
  format = num,
  className,
}: {
  value: number;
  delay?: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  // Callers pass inline formatters; keep the latest without restarting the count.
  const fmt = useRef(format);
  useEffect(() => {
    fmt.current = format;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const format = fmt.current;
    if (reduced || value === 0) {
      el.textContent = format(value);
      return;
    }
    el.textContent = format(0);
    const controls = animate(0, value, {
      duration: Math.min(1.5, 0.85 + Math.log10(value + 1) * 0.2),
      delay,
      ease: countUpEase as unknown as [number, number, number, number],
      onUpdate: (v) => {
        el.textContent = format(Math.max(0, Math.round(v)));
      },
    });
    return () => controls.stop();
  }, [value, delay, reduced]);

  return (
    <>
      <span ref={ref} aria-hidden className={className}>
        {format(reduced ? value : 0)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </>
  );
}

/** Small labels the layouts place (months, weekdays, languages), in viewport coordinates. */
export function Labels({
  labels,
  className = "",
  render,
}: {
  labels?: Label[];
  className?: string;
  render?: (l: Label) => ReactNode;
}) {
  if (!labels?.length) return null;
  return (
    <Item className="pointer-events-none absolute inset-0" style={{ transformOrigin: "50% 50%" }}>
      <div aria-hidden>
        {labels.map((l) => (
          <span
            key={l.key}
            className={`type-body absolute leading-none whitespace-nowrap ${l.strong ? "font-semibold" : ""} ${className}`}
            style={{
              left: l.x,
              top: l.y,
              width: l.w,
              textAlign: l.align === "center" ? "center" : "left",
            }}
          >
            {render ? render(l) : l.text}
          </span>
        ))}
      </div>
    </Item>
  );
}
