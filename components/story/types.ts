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

export type SlideProps = { ctx: StoryCtx; layout: LayoutResult | null; nav: Nav };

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
};
