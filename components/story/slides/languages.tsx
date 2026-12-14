"use client";

import { pct } from "@/lib/format";
import { languageLayout } from "@/lib/layouts";
import type { LanguageStat } from "@/lib/stats";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { Frame, Item, Labels, Reveal } from "../ui";

const MAX = 4;

/** Top four, and everything else as "Other". */
export function languageShares(langs: LanguageStat[]) {
  const top = langs.slice(0, MAX).map((l) => ({ name: l.name, share: l.share }));
  const rest = langs.slice(MAX).reduce((s, l) => s + l.share, 0);
  return rest > 0.005 ? [...top, { name: "Other", share: rest }] : top;
}

function andList(xs: string[]) {
  return xs.length <= 1 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

function LanguagesContent({ ctx, layout }: SlideProps) {
  const langs = ctx.wrap!.stats.languages;
  const shares = languageShares(langs);
  const top = langs[0];
  const others = langs.slice(1, MAX).map((l) => l.name);
  const byName = new Map(shares.map((l) => [l.name, l.share]));
  const tail =
    langs.length === 1
      ? "One language, all year. Loyal."
      : langs.length === 2
        ? `Plus a little ${others[0]} on the side.`
        : `Plus ${andList(others)}. Showing off, frankly.`;

  return (
    <Frame>
      <Reveal delay={0.2} stagger={0.55}>
        <Item as="h2" hero className="type-display max-w-[14ch] text-[clamp(2.3rem,10.5vw,6.2rem)]">
          You mostly wrote {top.name}.
        </Item>
        <Labels
          labels={layout?.labels}
          className="text-[1rem] sm:text-lg"
          render={(l) => (
            <span>
              {l.text} <span className="font-normal opacity-90">{pct(byName.get(l.text) ?? 0)}%</span>
            </span>
          )}
        />
      </Reveal>
      <Slot className="mt-6 mb-[clamp(3.5rem,14vw,5.5rem)] min-h-0 flex-1 sm:mt-10" />
      <Reveal delay={1.5}>
        <Item
          as="p"
          className="type-body absolute right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 text-[1.1rem] sm:right-12 sm:bottom-10 sm:left-12 sm:text-xl"
        >
          <span className="sr-only">
            {shares.map((l) => `${l.name} ${pct(l.share)}%`).join(", ")}.{" "}
          </span>
          {tail}
        </Item>
      </Reveal>
    </Frame>
  );
}

export const languagesSlide: SlideDef = {
  id: "languages",
  title: "Top languages",
  theme: themes.languages,
  layout: (input, ctx) => languageLayout(input, languageShares(ctx.wrap!.stats.languages)),
  Content: LanguagesContent,
};
