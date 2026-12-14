"use client";

import { dayIndex } from "@/lib/cells";
import { longDate, MONTHS, num } from "@/lib/format";
import { busiestLayout } from "@/lib/layouts";
import { color, themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { CountUp, Frame, Item, Labels, Reveal } from "../ui";

function BusiestContent({ ctx, layout }: SlideProps) {
  const s = ctx.wrap!.stats;
  const day = s.busiestDay!;
  const month = s.busiestMonth!;
  const giant = layout?.boxes?.giant;
  const digits = String(day.count).length;
  // The number lives inside its own giant square.
  const fontSize = giant ? giant.w * (digits <= 2 ? 0.66 : digits === 3 ? 0.48 : 0.37) : 0;
  const chart = layout?.boxes?.chart;
  const landscape = !!(giant && chart && chart.x > giant.x + giant.w);

  return (
    <Frame>
      <h2 className="sr-only">
        Your busiest day was {longDate(day.date)}, with {num(day.count)} contributions. Your busiest month was{" "}
        {MONTHS[month.month]}.
      </h2>
      <Reveal delay={0.05}>
        <Item aria-hidden className="type-display max-w-[16ch] text-[clamp(2.1rem,9vw,5.2rem)]">
          Your busiest day.
        </Item>
      </Reveal>
      <Slot className="mt-6 mb-[clamp(4.5rem,18vw,6rem)] min-h-0 flex-1 sm:mt-10" />

      {giant && (
        <Reveal delay={0.5} stagger={0.55} className="pointer-events-none absolute inset-0">
          <Item
            hero
            className="type-hero type-number absolute flex items-end"
            style={{
              left: giant.x,
              top: giant.y,
              width: giant.w,
              height: giant.h,
              padding: giant.w * 0.07,
              fontSize,
              color: color.paper,
              transformOrigin: "0% 100%",
            }}
          >
            <CountUp value={day.count} delay={0.7} />
          </Item>
          <Item
            className="type-body absolute text-[1.05rem] leading-snug sm:text-xl"
            style={
              landscape && chart
                ? { left: chart.x, top: chart.y, width: Math.min(chart.w, 420) }
                : { left: giant.x + giant.w + 14, top: giant.y, right: 20 }
            }
          >
            <span aria-hidden>
              <span className="font-semibold">{day.count === 1 ? "contribution" : "contributions"}</span> on{" "}
              {longDate(day.date)}.
            </span>
          </Item>
          <Labels labels={layout?.labels} className="text-[0.85rem] sm:text-base" />
          <Item
            as="p"
            className="type-body absolute right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 max-w-[44ch] text-[1.1rem] sm:right-12 sm:bottom-10 sm:left-12 sm:text-xl"
          >
            <span aria-hidden>
              And your biggest month? {MONTHS[month.month]}, with {num(month.total)} contributions.
              {month.month === 11 ? " Cutting it fine." : ""}
            </span>
          </Item>
        </Reveal>
      )}
    </Frame>
  );
}

export const busiestSlide: SlideDef = {
  id: "busiest",
  title: "Busiest day and month",
  theme: themes.busiest,
  layout: (input, ctx) => {
    const s = ctx.wrap!.stats;
    return busiestLayout(input, dayIndex(ctx.wrap!.year, s.busiestDay!.date), s.busiestMonth!.month);
  },
  Content: BusiestContent,
};
