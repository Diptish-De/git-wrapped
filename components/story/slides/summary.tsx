"use client";

import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { CardFace } from "@/components/share/CardFace";
import { cardData, cardGrid, fitCard } from "@/lib/card";
import { calendarLayout } from "@/lib/layouts";
import { color, spring, themes } from "@/lib/tokens";
import { sfx } from "../../sound/sfx";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { Frame, Item, Reveal } from "../ui";

type Busy = "idle" | "working" | "done" | "error";

function Actions({ login, year, onRestart }: { login: string; year: number; onRestart: () => void }) {
  const [dl, setDl] = useState<Busy>("idle");
  const [copy, setCopy] = useState<"idle" | "done" | "manual">("idle");
  const [url, setUrl] = useState("");
  const timers = useRef<number[]>([]);
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);

  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms));

  async function download() {
    if (dl === "working") return;
    setDl("working");
    try {
      const res = await fetch(`/api/card?login=${encodeURIComponent(login)}`);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `git-wrapped-${year}-${login}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      later(() => URL.revokeObjectURL(href), 10_000);
      setDl("done");
      sfx.chime();
      later(() => setDl("idle"), 2500);
    } catch {
      setDl("error");
      sfx.uhoh();
    }
  }

  async function copyLink() {
    const link = `${window.location.origin}/u/${encodeURIComponent(login)}`;
    setUrl(link);
    try {
      await navigator.clipboard.writeText(link);
      setCopy("done");
      sfx.blip();
      later(() => setCopy("idle"), 2500);
    } catch {
      setCopy("manual");
    }
  }

  const dlLabel =
    dl === "working"
      ? "Making your image…"
      : dl === "done"
        ? "Downloaded"
        : dl === "error"
          ? "Couldn’t make it. Try again"
          : "Download image";

  const button =
    "type-display h-13 px-5 text-[1.15rem] transition-colors focus-visible:outline-ink sm:text-[1.25rem]";

  return (
    <div data-no-nav className="grid grid-cols-2 gap-2 sm:gap-3">
      <button
        type="button"
        onClick={download}
        aria-busy={dl === "working"}
        className={`${button} col-span-2 bg-ink text-paper hover:bg-plum`}
      >
        {dlLabel}
      </button>
      <button
        type="button"
        onClick={copyLink}
        className={`${button} border-2 border-ink text-ink hover:bg-ink hover:text-paper`}
      >
        {copy === "done" ? "Link copied" : "Copy link"}
      </button>
      <button
        type="button"
        onClick={onRestart}
        className={`${button} border-2 border-ink text-ink hover:bg-ink hover:text-paper`}
      >
        Start again
      </button>
      {copy === "manual" && (
        <label className="type-body col-span-2 text-base">
          Copy this link:
          <input
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="mt-1 block h-11 w-full border-2 border-ink bg-paper px-3 text-ink"
          />
        </label>
      )}
      <p role="status" className="sr-only">
        {dl === "done" ? "Image downloaded." : dl === "error" ? "The image couldn’t be made. Try again." : ""}
        {copy === "done" ? "Link copied." : ""}
      </p>
    </div>
  );
}

function SummaryContent({ ctx, layout, nav }: SlideProps) {
  const wrap = ctx.wrap!;
  const data = useMemo(() => cardData(wrap), [wrap]);
  const card = layout?.boxes?.card;
  return (
    <Frame>
      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row lg:gap-16">
        <Slot className="min-h-0 flex-1 lg:w-[40%] lg:flex-none" />
        <Reveal delay={0.9} stagger={0.3} className="lg:flex lg:flex-1 lg:flex-col lg:justify-center">
          <Item as="h2" hero className="type-display sr-only text-[clamp(3rem,5.6vw,6.5rem)] lg:not-sr-only">
            That&rsquo;s your {wrap.year}, @{wrap.user.login}.
          </Item>
          <Item as="p" className="type-body hidden max-w-[34ch] text-xl lg:mt-5 lg:mb-10 lg:block">
            Save the card for your story, send the link to a friend, or watch the whole thing again.
          </Item>
          <Item className="lg:max-w-md">
            <Actions login={wrap.user.login} year={wrap.year} onRestart={nav.restart} />
          </Item>
        </Reveal>
      </div>
      {card && (
        <Reveal delay={0.55}>
          <Item className="pointer-events-none">
            <CardFace data={data} card={card} />
          </Item>
        </Reveal>
      )}
    </Frame>
  );
}

/** The card's own background sits under the squares, so they can land on it. */
function SummaryUnderlay({ layout }: SlideProps) {
  const card = layout?.boxes?.card;
  if (!card) return null;
  return (
    <motion.div
      className="absolute"
      style={{ left: card.x, top: card.y, width: card.w, height: card.h, background: color.plum, borderRadius: 6 }}
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={spring}
    />
  );
}

export const summarySlide: SlideDef = {
  id: "summary",
  title: "Your card",
  theme: themes.summary,
  layout: (input) => {
    const card = fitCard(input.slot);
    const res = calendarLayout({ ...input, slot: cardGrid(card) }, { bands: 1, labels: false, maxPitch: 200 });
    return { ...res, boxes: { ...res.boxes, card } };
  },
  Content: SummaryContent,
  Underlay: SummaryUnderlay,
};
