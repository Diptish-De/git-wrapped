"use client";

import { pct, plural } from "@/lib/format";
import { languageLayout, waffleLayout } from "@/lib/layouts";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { CountUp, Frame, Item, Labels, Reveal } from "../ui";

/** Long repo names still need to fit: step the size down with length. */
function nameSize(name: string) {
  const n = name.length;
  if (n <= 8) return "text-[clamp(3.6rem,19vw,12rem)]";
  if (n <= 14) return "text-[clamp(2.8rem,13vw,9rem)]";
  if (n <= 22) return "text-[clamp(2.2rem,9.5vw,6.5rem)]";
  return "text-[clamp(1.9rem,7vw,4.8rem)]";
}

function RepoContent({ ctx }: SlideProps) {
  const repo = ctx.wrap!.stats.topRepo!;
  const share = pct(repo.share);
  const tail = repo.isPrivate
    ? "We won't say which one. Your secret's safe with us."
    : repo.language
      ? `Mostly ${repo.language}.${share >= 70 ? " You know what you like." : ""}`
      : share >= 70
        ? "You know what you like."
        : "";
  return (
    <Frame>
      <h2 className="sr-only">
        Your top repo was {repo.name}, with {plural(repo.commits, "commit")}: {share}% of all your commits.
      </h2>
      <Reveal delay={0.25} stagger={0.45}>
        <Item aria-hidden className="type-body text-[1.15rem] sm:text-2xl">
          Your favourite place to be
        </Item>
        <Item
          hero
          aria-hidden
          className={`type-display mt-1 [overflow-wrap:anywhere] ${nameSize(repo.name)}`}
        >
          {repo.name}
        </Item>
        <Item aria-hidden className="type-display mt-3 text-[clamp(1.5rem,6vw,3rem)]">
          <CountUp value={repo.commits} delay={1.1} /> {repo.commits === 1 ? "commit" : "commits"}, {share}% of all of
          them.
        </Item>
      </Reveal>
      <Slot className="mt-6 mb-[clamp(3.5rem,14vw,5.5rem)] min-h-0 flex-1 sm:mt-8" />
      {tail && (
        <Reveal delay={1.8}>
          <Item
            as="p"
            className="type-body absolute right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 text-[1.1rem] sm:right-12 sm:bottom-10 sm:left-12 sm:text-xl"
          >
            {tail}
          </Item>
        </Reveal>
      )}
    </Frame>
  );
}

/** No commits to any repo, but other contributions: show what the year was made of instead. */
function MixContent({ ctx, layout }: SlideProps) {
  const b = ctx.wrap!.stats.breakdown;
  const names: Record<string, string> = {
    "Pull requests": plural(b.pullRequests, "pull request"),
    Reviews: plural(b.reviews, "review"),
    Issues: plural(b.issues, "issue"),
  };
  return (
    <Frame>
      <Reveal delay={0.25} stagger={0.5}>
        <Item as="h2" hero className="type-display max-w-[16ch] text-[clamp(2.2rem,9.5vw,5.4rem)]">
          No commits this year. But you were far from idle.
        </Item>
        <Labels
          labels={layout?.labels}
          className="text-[1rem] sm:text-lg"
          render={(l) => <span>{names[l.text] ?? l.text}</span>}
        />
      </Reveal>
      <Slot className="mt-6 mb-[clamp(3.5rem,14vw,5.5rem)] min-h-0 flex-1 sm:mt-10" />
      <Reveal delay={1.5}>
        <Item
          as="p"
          className="type-body absolute right-5 bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-5 text-[1.1rem] sm:right-12 sm:bottom-10 sm:left-12 sm:text-xl"
        >
          Reviewing, discussing, unblocking. The work nobody puts on a graph. Until now.
        </Item>
      </Reveal>
    </Frame>
  );
}

export const repoSlide: SlideDef = {
  id: "repo",
  title: "Top repo",
  theme: themes.repo,
  layout: (input, ctx) => {
    const repo = ctx.wrap!.stats.topRepo!;
    const days = input.cells.filter((c) => !c.pad).length;
    return waffleLayout(input, Math.max(1, Math.round(repo.share * days)));
  },
  Content: RepoContent,
};

export const mixSlide: SlideDef = {
  id: "mix",
  title: "What your year was made of",
  theme: themes.repo,
  layout: (input, ctx) => {
    const b = ctx.wrap!.stats.breakdown;
    const parts = [
      { name: "Pull requests", share: b.pullRequests },
      { name: "Reviews", share: b.reviews },
      { name: "Issues", share: b.issues },
    ].filter((p) => p.share > 0);
    return languageLayout(input, parts.length ? parts : [{ name: "Issues", share: 1 }]);
  },
  Content: MixContent,
};

