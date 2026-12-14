"use client";

import { dayIndex } from "@/lib/cells";
import { shortDate } from "@/lib/format";
import { streakLayout } from "@/lib/layouts";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { CountUp, Frame, Item, Reveal } from "../ui";

function currentLine(current: { length: number } | null, isLongest: boolean) {
  if (!current) return "Your current streak is having a little rest.";
  if (isLongest) return "And it’s still going. Don’t you dare stop now.";
  if (current.length === 1) return "You showed up today. Tomorrow makes it a streak.";
  return `You’re on a ${current.length}-day streak right now. Keep it going.`;
}

function StreakContent({ ctx }: SlideProps) {
  const s = ctx.wrap!.stats;
  const ls = s.longestStreak!;
  const cur = s.currentStreak;
  const isLongest = !!cur && cur.end === ls.end && cur.start === ls.start;
  const copy =
    ls.length === 1
      ? "One day at a time. Literally."
      : `From ${shortDate(ls.start)} to ${shortDate(ls.end)}, you didn’t miss a single day.`;

  return (
    <Frame>
      <h2 className="sr-only">Your longest streak was {ls.length} days in a row.</h2>
      <Reveal delay={0.35}>
        <Item hero className="flex items-end gap-3 sm:gap-6">
          <span className="type-hero type-number -ml-[0.04em] text-[clamp(8.5rem,46vw,26rem)] leading-[0.74]">
            <CountUp value={ls.length} />
          </span>
          <span aria-hidden className="type-display pb-[0.12em] text-[clamp(1.7rem,7vw,4.2rem)]">
            {ls.length === 1 ? "day" : "days"}
            <br />
            in a row.
          </span>
        </Item>
      </Reveal>
      <Slot className="my-6 min-h-0 flex-1 sm:my-10" />
      <Reveal delay={1.3}>
        <Item as="p" className="type-body max-w-[44ch] text-[1.1rem] sm:text-xl">
          {copy} {currentLine(cur, isLongest)}
        </Item>
      </Reveal>
    </Frame>
  );
}

export const streakSlide: SlideDef = {
  id: "streak",
  title: "Longest streak",
  theme: themes.streak,
  layout: (input, ctx) => {
    const ls = ctx.wrap!.stats.longestStreak!;
    return streakLayout(input, { start: dayIndex(ctx.wrap!.year, ls.start), length: ls.length });
  },
  Content: StreakContent,
};
