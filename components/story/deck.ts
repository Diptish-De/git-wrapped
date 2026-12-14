import type { Wrap } from "@/lib/types";
import { busiestSlide } from "./slides/busiest";
import { calendarSlide, introSlide, totalSlide } from "./slides/opening";
import { streakSlide } from "./slides/streak";
import type { SlideDef } from "./types";

/** The slides for this year, in order. Some only make sense with data behind them. */
export function buildDeck(wrap: Wrap): SlideDef[] {
  const s = wrap.stats;
  const deck: SlideDef[] = [introSlide, totalSlide, calendarSlide];
  if (s.longestStreak) deck.push(streakSlide);
  if (s.busiestDay && s.busiestMonth) deck.push(busiestSlide);
  return deck;
}
