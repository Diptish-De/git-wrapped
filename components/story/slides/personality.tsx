"use client";

import { FRAMED, huddleLayout, personalityLayout } from "@/lib/layouts";
import { themes } from "@/lib/tokens";
import { Slot } from "../slot";
import type { SlideDef, SlideProps } from "../types";
import { Frame, Item, Reveal, Scramble } from "../ui";

function Words({ ctx }: SlideProps) {
  const p = ctx.wrap!.stats.personality;
  return (
    <Reveal delay={0.7} stagger={0.5}>
      <Item className="type-body text-[1.1rem] sm:text-2xl">Your coder personality</Item>
      <Item as="h2" hero className="type-display mt-2 max-w-[9ch] text-[clamp(3.2rem,16vw,10.5rem)] leading-[0.88]">
        <Scramble text={p.name} delay={1.15} />
      </Item>
      <Item as="p" className="type-display mt-5 max-w-[22ch] text-[clamp(1.4rem,5.6vw,2.7rem)] leading-[1.05]">
        {p.line}
      </Item>
      <Item as="p" className="type-body mt-4 max-w-[40ch] text-[1.05rem] sm:text-xl">
        {p.reason}
      </Item>
    </Reveal>
  );
}

/** The drumroll: every square huddles up and breathes while we "decide". */
function Prelude() {
  return (
    <Frame>
      <Reveal delay={0.2}>
        <Item as="p" className="type-display max-w-[16ch] text-[clamp(2rem,8vw,4.5rem)] leading-[0.95]">
          Reading your squares like tea leaves…
        </Item>
      </Reveal>
      <Slot name="prelude" className="mt-6 min-h-0 flex-1" />
    </Frame>
  );
}

function PersonalityContent(props: SlideProps) {
  if (props.phase === "prelude") return <Prelude />;
  const framed = FRAMED.includes(props.ctx.wrap!.stats.personality.id);
  if (framed) {
    // The year runs around the edge like a frame, and you're the picture.
    return (
      <Frame>
        <Slot className="absolute inset-x-3 top-[72px] bottom-3 sm:inset-x-6 sm:top-[88px] sm:bottom-6" />
        <div className="flex flex-1 flex-col justify-center px-4 py-6 sm:px-10">
          <Words {...props} />
        </div>
      </Frame>
    );
  }
  return (
    <Frame>
      <Words {...props} />
      <Slot className="mt-6 min-h-0 flex-1" />
    </Frame>
  );
}

export const personalitySlide: SlideDef = {
  id: "personality",
  title: "Your coder personality",
  theme: themes.personality,
  layout: (input, ctx) => personalityLayout(input, ctx.wrap!.stats.personality.id),
  Content: PersonalityContent,
  prelude: { ms: 1900, layout: huddleLayout },
};
