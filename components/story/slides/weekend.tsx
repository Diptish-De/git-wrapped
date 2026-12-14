"use client";

import { pct, WEEKDAYS } from "@/lib/format";
import { weekdayLayout } from "@/lib/layouts";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { CountUp, Frame, Item, Labels, Reveal } from "../ui";

function quip(share: number) {
  if (share === 0) return "Not one weekend contribution. Weekends are sacred, and we respect that.";
  if (share < 0.1) return "You mostly kept your weekends free. Healthy.";
  if (share < 0.25) return "A little weekend tinkering never hurt anyone.";
  if (share <= 0.35) return "Saturdays are basically workdays at this point.";
  return "Do you... have weekends?";
}

const percent = (n: number) => `${n}%`;

function WeekendContent({ ctx, layout }: SlideProps) {
  const s = ctx.wrap!.stats;
  const share = pct(s.weekend.share);
  const fav = s.mostActiveWeekday;
  return (
    <Frame>
      <h2 className="sr-only">{share}% of your contributions happened on a weekend.</h2>
      <Reveal delay={0.4}>
        <Item hero className="flex flex-wrap items-end gap-x-4 gap-y-1">
          <span className="type-hero type-number -ml-[0.04em] text-[clamp(7.5rem,38vw,22rem)] leading-[0.76]">
            <CountUp value={share} format={percent} />
          </span>
          <span aria-hidden className="type-display max-w-[11ch] pb-[0.15em] text-[clamp(1.6rem,6.5vw,3.6rem)]">
            of your work happened on a weekend.
          </span>
        </Item>
      </Reveal>
      <Slot className="mt-6 mb-[clamp(5rem,20vw,6.5rem)] min-h-0 flex-1 sm:mt-10" />
      <Reveal delay={1.2} stagger={0.3}>
        <Labels labels={layout?.labels} className="text-[0.85rem] sm:text-base" />
        <Item
          as="p"
          className="type-body absolute right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 max-w-[46ch] text-[1.1rem] sm:right-12 sm:bottom-10 sm:left-12 sm:text-xl"
        >
          {quip(s.weekend.share)}
          {fav ? ` Your favourite day to ship was ${WEEKDAYS[fav.weekday]}.` : ""}
        </Item>
      </Reveal>
    </Frame>
  );
}

export const weekendSlide: SlideDef = {
  id: "weekend",
  title: "Weekdays and weekends",
  theme: themes.weekend,
  layout: (input) => weekdayLayout(input),
  Content: WeekendContent,
};
