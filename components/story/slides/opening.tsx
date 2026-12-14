"use client";

import { num, plural } from "@/lib/format";
import { calendarLayout, pixelTextLayout } from "@/lib/layouts";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { Frame, Item, Labels, Reveal } from "../ui";

/* -------------------------------------------------------------------- intro */

function IntroContent({ ctx }: SlideProps) {
  const year = ctx.wrap?.year ?? 2026;
  return (
    <Frame>
      <Slot className="min-h-0 flex-1" />
      <Reveal className="pt-6 sm:pt-10">
        <Item as="h2" hero className="type-display text-[clamp(2.8rem,13vw,8.5rem)]">
          Let&rsquo;s look at your {year}.
        </Item>
        <Item as="p" className="type-body mt-4 text-[1.1rem] sm:text-xl">
          Tap the right side, swipe, or press → to keep going.
        </Item>
      </Reveal>
    </Frame>
  );
}

export const introSlide: SlideDef = {
  id: "intro",
  title: "Your year",
  theme: themes.intro,
  layout: (input, ctx) => {
    const year = String(ctx.wrap?.year ?? 2026);
    // On a tall screen "20 / 26" stacked is twice the size of "2026" in a row.
    const tall = input.slot.h > input.slot.w * 0.75;
    return pixelTextLayout(input, tall ? [year.slice(0, 2), year.slice(2)] : year);
  },
  Content: IntroContent,
};

/* -------------------------------------------------------------------- total */

function TotalContent({ ctx, layout }: SlideProps) {
  const s = ctx.wrap!.stats;
  const b = s.breakdown;
  const parts = [
    b.commits && plural(b.commits, "commit"),
    b.pullRequests && plural(b.pullRequests, "pull request"),
    b.issues && plural(b.issues, "issue"),
    b.reviews && plural(b.reviews, "review"),
  ].filter(Boolean) as string[];
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : (parts[0] ?? "");
  const box = layout?.boxes?.text;
  return (
    <Frame>
      <h2 className="sr-only">
        In {s.year} you made {num(s.total)} contributions.
      </h2>
      {/* The squares spell the number in the middle; the words hang off its edges. */}
      <Slot className="mt-[clamp(3.5rem,14vw,7rem)] mb-[clamp(9rem,40vw,13rem)] min-h-0 flex-1" />
      {box && (
        <Reveal delay={0.1} stagger={0.75} className="pointer-events-none absolute inset-0">
          <Item
            hero
            className="type-display absolute pr-5 text-[clamp(2.2rem,10vw,5.5rem)]"
            style={{ left: box.x, top: box.y - 14, translate: "0 -100%" }}
          >
            <span aria-hidden>In {s.year} you made</span>
          </Item>
          <div className="absolute right-5 sm:right-12" style={{ left: box.x, top: box.y + box.h + 16 }}>
            <Item className="type-display text-[clamp(2.2rem,10vw,5.5rem)]">
              <span aria-hidden>{s.total === 1 ? "contribution." : "contributions."}</span>
            </Item>
            <Item as="p" className="type-body mt-3 max-w-[40ch] text-[1.1rem] sm:text-xl">
              {list ? `${list}.` : null}
              {b.restricted > 0 ? ` Plus ${num(b.restricted)} in private repos we can't see.` : null}
            </Item>
          </div>
        </Reveal>
      )}
    </Frame>
  );
}

export const totalSlide: SlideDef = {
  id: "total",
  title: "Total contributions",
  theme: themes.total,
  layout: (input, ctx) => pixelTextLayout(input, num(ctx.wrap!.stats.total)),
  Content: TotalContent,
};

/* ----------------------------------------------------------------- calendar */

function daysOffLine(zero: number, elapsed: number) {
  if (zero === 0) return "Not one day off. Please drink some water.";
  if (zero < 30) return `Only ${plural(zero, "day")} off. Someone get this person a holiday.`;
  if (zero > elapsed * 0.7) return `The other ${num(zero)} were for touching grass.`;
  return `${plural(zero, "day")} off. You earned every one.`;
}

function CalendarContent({ ctx, layout }: SlideProps) {
  const s = ctx.wrap!.stats;
  return (
    <Frame>
      <Reveal delay={0.15} stagger={0.5}>
        <Item as="h2" hero className="type-display text-[clamp(2.4rem,11vw,6rem)]">
          Here&rsquo;s every day of it.
        </Item>
        <Labels labels={layout?.labels} className="text-[0.8rem] sm:text-[0.95rem]" />
        <Item as="p" className="type-body absolute right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 max-w-[46ch] text-[1.1rem] sm:right-12 sm:bottom-10 sm:left-12 sm:text-xl">
          You showed up on {num(s.activeDays)} of {plural(s.elapsedDays, "day")}{s.elapsedDays < 365 ? " so far" : ""}.{" "}
          {daysOffLine(s.zeroDays, s.elapsedDays)}
        </Item>
      </Reveal>
      <Slot className="mt-6 mb-24 min-h-0 flex-1 sm:mt-10 sm:mb-28" />
    </Frame>
  );
}

export const calendarSlide: SlideDef = {
  id: "calendar",
  title: "Your calendar",
  theme: themes.calendar,
  layout: (input) => calendarLayout(input),
  Content: CalendarContent,
};
