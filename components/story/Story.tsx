"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useReducedMotion } from "../useReducedMotion";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { LayoutResult, Rect, Target } from "@/lib/layouts";
import { springSoft } from "@/lib/tokens";
import { sfx, toggleMuted, useMuted } from "../sound/sfx";
import { SpeakerPaths } from "../sound/SoundToggle";
import { Field, type Shock } from "./Field";
import { SlideIdContext, SlotContext } from "./slot";
import type { Nav, SlideDef, StoryCtx } from "./types";

const AUTO_MS = 6500;

type Side = "left" | "right";

function useViewport() {
  const [v, setV] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const f = () => setV({ w: window.innerWidth, h: window.innerHeight });
    f();
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return v;
}

const sameRect = (a: Rect | undefined, b: Rect) =>
  !!a && Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.w - b.w) < 0.5 && Math.abs(a.h - b.h) < 0.5;

/* ------------------------------------------------------------------ backdrop */

type Layer = { key: number; color: string; from: Side };

/** Each new field colour wipes in from the side you tapped. */
function Backdrop({ layers, reduced }: { layers: Layer[]; reduced: boolean }) {
  return (
    <div aria-hidden className="absolute inset-0">
      {layers.map((l, i) => (
        <motion.div
          key={l.key}
          className="absolute inset-0"
          style={{ background: l.color, transformOrigin: l.from === "right" ? "100% 50%" : "0% 50%" }}
          initial={i === 0 ? false : reduced ? { opacity: 0 } : { scaleX: 0 }}
          animate={reduced ? { opacity: 1 } : { scaleX: 1 }}
          transition={reduced ? { duration: 0.4 } : springSoft}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------- chrome */

function Progress({ count, index, playing }: { count: number; index: number; playing: boolean }) {
  return (
    <div className="flex gap-1.5" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="h-[3px] flex-1 overflow-hidden rounded-full"
          style={{ background: "color-mix(in srgb, currentColor 28%, transparent)" }}
        >
          {i < index ? (
            <div className="h-full w-full bg-current" />
          ) : i === index ? (
            <motion.div
              key={`${index}-${playing}`}
              className="h-full w-full origin-left bg-current"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              // While auto-playing, the bar is a timer, so it fills at a constant rate.
              transition={playing ? { duration: AUTO_MS / 1000, ease: "linear" } : springSoft}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-[3px] transition-colors hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
        {children}
      </svg>
    </button>
  );
}

const avatarSrc = (url: string) => (url.startsWith("data:") ? url : `${url}${url.includes("?") ? "&" : "?"}s=64`);

/* -------------------------------------------------------------------- story */

export function Story({ deck, ctx }: { deck: SlideDef[]; ctx: StoryCtx }) {
  const router = useRouter();
  const reduced = useReducedMotion();
  const muted = useMuted();
  const viewport = useViewport();

  const [{ index, from, first }, setNav] = useState({ index: 0, from: "right" as Side, first: deck[0].id });
  // A new deck (loading → ready, or → error) starts again from its first slide.
  let i = index;
  if (first !== deck[0].id) {
    i = 0;
    setNav({ index: 0, from: "right", first: deck[0].id });
  }
  const slide = deck[Math.min(i, deck.length - 1)];
  const last = deck.length - 1;

  /* ----- every move sends a shockwave through the squares, from your tap (or that edge) */
  const [shock, setShock] = useState<Shock | null>(null);
  const shockAt = useCallback((x: number, y: number) => setShock((s) => ({ x, y, n: (s?.n ?? 0) + 1 })), []);

  /* ----- slots (measured by each slide's <Slot>) */
  const [slots, setSlots] = useState<Record<string, Rect>>({});
  const registry = useMemo(
    () => ({
      register: (id: string, rect: Rect) =>
        setSlots((prev) => (sameRect(prev[id], rect) ? prev : { ...prev, [id]: rect })),
    }),
    [],
  );

  /* ----- a slide's prelude (the personality drumroll) plays once, then bursts into the reveal */
  const [played, setPlayed] = useState<ReadonlySet<string>>(() => new Set());
  const prelude = !reduced && slide.prelude && !played.has(slide.id) ? slide.prelude : null;
  const slotKey = prelude ? `${slide.id}:prelude` : slide.id;
  const slot = slots[slotKey];
  const latestSlot = useRef(slot);
  useEffect(() => {
    latestSlot.current = slot;
  });
  const reveal = useCallback(() => {
    setPlayed((p) => new Set(p).add(slide.id));
    const r = latestSlot.current;
    if (r) shockAt(r.x + r.w / 2, r.y + r.h / 2);
    sfx.tada();
  }, [slide.id, shockAt]);
  useEffect(() => {
    if (!prelude) return;
    const t = window.setTimeout(reveal, prelude.ms);
    const stopRoll = sfx.drumroll(prelude.ms);
    return () => {
      window.clearTimeout(t);
      stopRoll();
    };
  }, [prelude, reveal]);

  const go = useCallback(
    (to: number, side: Side, at?: { x: number; y: number }) => {
      // Mid-drumroll, "next" means "show me", not "skip it".
      if (prelude && to > i) return reveal();
      const target = Math.max(0, Math.min(last, to));
      if (target === i) return;
      setNav((s) => ({ ...s, index: target, from: side }));
      shockAt(at?.x ?? (side === "right" ? window.innerWidth : 0), at?.y ?? window.innerHeight / 2);
      // Each slide has its own note up the scale, so tapping through plays a little tune.
      sfx.step(target, target > i);
    },
    [i, last, prelude, reveal, shockAt],
  );
  const nav: Nav = useMemo(
    () => ({
      next: () => go(i + 1, "right"),
      prev: () => go(i - 1, "left"),
      restart: () => go(0, "left"),
      exit: () => router.push("/"),
      index: i,
      count: deck.length,
    }),
    [go, i, deck.length, router],
  );

  /* ----- backdrop layers: push one per colour change, keep the last few */
  const [layers, setLayers] = useState<Layer[]>([{ key: 0, color: slide.theme.bg, from: "right" }]);
  const top = layers[layers.length - 1];
  if (top.color !== slide.theme.bg) {
    setLayers([...layers, { key: top.key + 1, color: slide.theme.bg, from }].slice(-3));
  }

  /* ----- slot → layout → targets */
  const layout: LayoutResult | null = useMemo(
    () => (slot && viewport.w ? (prelude ?? slide).layout({ cells: ctx.cells, slot, viewport }, ctx) : null),
    [slide, prelude, slot, viewport, ctx],
  );
  // Until a new slide's slot is measured, the squares hold their last arrangement.
  const [held, setHeld] = useState<Target[] | null>(null);
  if (layout && layout.targets !== held) setHeld(layout.targets);
  const targets = layout?.targets ?? held;

  const wave = useMemo(
    () => (slide.pulse ? ctx.cells.map((c) => (c.pad ? null : ((c.week + c.weekday * 1.5) * 0.04) % 1.7)) : null),
    [slide.pulse, ctx.cells],
  );
  const pulse = layout?.pulse ?? wave;

  /* ----- auto-play: off by default */
  const [playing, setAutoPlay] = useState(false);
  // It stops on its own at the last slide (and stays stopped if you step back).
  if (playing && i >= last) setAutoPlay(false);
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => go(i + 1, "right"), AUTO_MS);
    return () => window.clearTimeout(t);
  }, [playing, i, go]);
  const togglePlay = () => {
    if (playing) return setAutoPlay(false);
    if (i >= last) go(0, "left");
    setAutoPlay(true);
  };

  /* ----- keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable]")) return;
      const onControl = !!el.closest("button, a");
      switch (e.key) {
        case "ArrowRight":
        case "PageDown":
          e.preventDefault();
          go(i + 1, "right");
          break;
        case "ArrowLeft":
        case "PageUp":
          e.preventDefault();
          go(i - 1, "left");
          break;
        case " ":
          if (onControl) return; // let Space press the focused button
          e.preventDefault();
          go(i + (e.shiftKey ? -1 : 1), e.shiftKey ? "left" : "right");
          break;
        case "Home":
          go(0, "left");
          break;
        case "End":
          go(last, "right");
          break;
        case "Escape":
          router.push("/");
          break;
        case "m":
        case "M":
          toggleMuted();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i, last, router]);

  /* ----- tap halves + swipe */
  const press = useRef<{ x: number; y: number; ignore: boolean } | null>(null);
  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    const ignore = !!(e.target as Element).closest("a, button, input, label, textarea, select, [data-no-nav]");
    press.current = { x: e.clientX, y: e.clientY, ignore };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const p = press.current;
    press.current = null;
    if (!p || p.ignore || deck.length < 2) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    const at = { x: e.clientX, y: e.clientY };
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) go(i + 1, "right", at);
      else go(i - 1, "left", at);
    } else if (Math.hypot(dx, dy) < 12) {
      if (e.clientX > window.innerWidth / 2) go(i + 1, "right", at);
      else go(i - 1, "left", at);
    }
  };

  const chrome = deck.length > 1;
  const { Content } = slide;

  return (
    <SlotContext.Provider value={registry}>
      <div
        className="fixed inset-0 overflow-hidden select-none"
        style={{ touchAction: "pan-y pinch-zoom", color: slide.theme.text }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (press.current = null)}
      >
        <Backdrop layers={layers} reduced={reduced} />
        <AnimatePresence initial={false}>
          {slide.Underlay && (
            <motion.div
              key={slide.id}
              aria-hidden
              className="pointer-events-none absolute inset-0"
              exit={{ opacity: 0, transition: { duration: 0.16 } }}
            >
              <slide.Underlay ctx={ctx} layout={layout} nav={nav} />
            </motion.div>
          )}
        </AnimatePresence>
        <Field
          targets={targets}
          color={slide.theme.square}
          pulse={pulse}
          reduced={reduced}
          scene={slide.id}
          viewport={viewport}
          shock={shock}
        />

        <h1 className="sr-only">{`@${ctx.login}'s ${ctx.wrap?.year ?? 2026} on GitHub`}</h1>

        <div className="absolute inset-0" aria-live="polite">
          <AnimatePresence initial={false}>
            <motion.section
              key={slotKey}
              className="absolute inset-0"
              aria-roledescription="slide"
              aria-label={chrome ? `${i + 1} of ${deck.length}: ${slide.title}` : slide.title}
              style={{ color: slide.theme.text }}
              exit={{ opacity: 0, transition: { duration: 0.16 } }}
            >
              <SlideIdContext.Provider value={slide.id}>
                <Content ctx={ctx} layout={layout} nav={nav} phase={prelude ? "prelude" : "main"} />
              </SlideIdContext.Provider>
            </motion.section>
          </AnimatePresence>
        </div>

        {chrome && (
          <div className="absolute inset-x-0 top-0 px-3 pt-[max(10px,env(safe-area-inset-top))] sm:px-6 sm:pt-4">
            <Progress count={deck.length} index={i} playing={playing} />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5 pl-1 text-[0.95rem]">
                {ctx.wrap && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarSrc(ctx.wrap.user.avatarUrl)}
                    alt={`@${ctx.wrap.user.login}'s avatar`}
                    width={26}
                    height={26}
                    className="h-[26px] w-[26px] shrink-0 rounded-[3px]"
                  />
                )}
                <span className="type-body truncate font-semibold">@{ctx.login}</span>
                {ctx.wrap?.demo && <span className="type-body hidden shrink-0 sm:inline">· demo data</span>}
              </div>
              <div className="flex shrink-0 items-center">
                <IconButton label="Previous slide" onClick={nav.prev}>
                  <path d="M12.5 4 6.5 10l6 6" stroke="currentColor" strokeWidth="2.2" fill="none" />
                </IconButton>
                <IconButton label="Next slide" onClick={nav.next}>
                  <path d="M7.5 4l6 6-6 6" stroke="currentColor" strokeWidth="2.2" fill="none" />
                </IconButton>
                <IconButton
                  label={playing ? "Pause auto-play" : "Auto-play the slides"}
                  pressed={playing}
                  onClick={togglePlay}
                >
                  {playing ? <path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5z" /> : <path d="M6 3.5v13L16 10z" />}
                </IconButton>
                <IconButton label="Sound effects" pressed={!muted} onClick={toggleMuted}>
                  <SpeakerPaths on={!muted} />
                </IconButton>
                <IconButton label="Close and pick another username" onClick={nav.exit}>
                  <path d="M5 5l10 10M15 5 5 15" stroke="currentColor" strokeWidth="2.2" />
                </IconButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </SlotContext.Provider>
  );
}
