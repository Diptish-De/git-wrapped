"use client";

import { createContext, useContext, useLayoutEffect, useRef } from "react";
import type { Rect } from "@/lib/layouts";

type SlotRegistry = { register: (id: string, rect: Rect) => void };

export const SlotContext = createContext<SlotRegistry | null>(null);
export const SlideIdContext = createContext<string>("");

/**
 * Reserves the part of a slide the squares will fill. The story measures it (in viewport px)
 * and hands the rectangle to the slide's layout. Keep it out of transformed ancestors.
 * A named slot (a slide's prelude) registers as "slide:name".
 */
export function Slot({ className, name }: { className?: string; name?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const registry = useContext(SlotContext);
  const slide = useContext(SlideIdContext);
  const id = name ? `${slide}:${name}` : slide;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !registry) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      registry.register(id, { x: r.left, y: r.top, w: r.width, h: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [id, registry]);

  return <div ref={ref} className={className} data-slot={id} />;
}
