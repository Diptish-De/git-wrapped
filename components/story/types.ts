import type { ComponentType } from "react";
import type { Cell } from "@/lib/cells";
import type { LayoutInput, LayoutResult } from "@/lib/layouts";
import type { Theme } from "@/lib/tokens";
import type { Wrap } from "@/lib/types";

export type StoryCtx = {
  login: string;
  wrap: Wrap | null;
  cells: Cell[];
};

export type Nav = {
  next: () => void;
  prev: () => void;
  restart: () => void;
  exit: () => void;
  index: number;
  count: number;
};

/** A slide with a prelude shows it first ("prelude"), then its real content ("main"). */
export type Phase = "prelude" | "main";

export type SlideProps = { ctx: StoryCtx; layout: LayoutResult | null; nav: Nav; phase?: Phase };

export type SlideDef = {
  id: string;
  /** Short, human name: used for the slide's accessible label. */
  title: string;
  theme: Theme;
  layout: (input: LayoutInput, ctx: StoryCtx) => LayoutResult;
  Content: ComponentType<SlideProps>;
  /** Drawn behind the squares (the summary card's background). */
  Underlay?: ComponentType<SlideProps>;
  /** Squares pulse in a wave while we wait (loading only). */
  pulse?: boolean;
  /**
   * A beat before the reveal, played on the first visit (and never with reduced motion).
   * Its content renders with phase "prelude" and measures `<Slot name="prelude">`.
   * Moving forward during it skips to the reveal instead of leaving the slide.
   */
  prelude?: { ms: number; layout: (input: LayoutInput, ctx: StoryCtx) => LayoutResult };
};
