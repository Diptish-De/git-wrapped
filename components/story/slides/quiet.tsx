"use client";

import { pixelTextLayout } from "@/lib/layouts";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { Frame, Item, Reveal } from "../ui";

/** Stands in for the total when there's nothing to count. Kind, not pitying. */
function QuietContent({ ctx }: SlideProps) {
  const year = ctx.wrap!.year;
  return (
    <Frame>
      <Slot className="min-h-0 flex-1" />
      <Reveal className="pt-6 sm:pt-10">
        <Item as="h2" hero className="type-display text-[clamp(2.6rem,12vw,7rem)]">
          A very quiet {year}.
        </Item>
        <Item as="p" className="type-body mt-4 max-w-[38ch] text-[1.15rem] sm:text-2xl">
          Not one contribution. Maybe you were out living. Maybe your work hides somewhere we
          can&rsquo;t see. The squares missed you either way.
        </Item>
        <Item as="p" className="type-body mt-3 max-w-[46ch] text-base sm:text-lg">
          Working in private repos? Turn on private contributions in your GitHub profile settings
          and they&rsquo;ll count here.
        </Item>
      </Reveal>
    </Frame>
  );
}

export const quietSlide: SlideDef = {
  id: "quiet",
  title: "A quiet year",
  theme: themes.quiet,
  layout: (input) => pixelTextLayout(input, "0"),
  Content: QuietContent,
};
