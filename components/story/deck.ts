import type { Wrap } from "@/lib/types";
import { busiestSlide } from "./slides/busiest";
import { languagesSlide } from "./slides/languages";
import { calendarSlide, introSlide, totalSlide } from "./slides/opening";
import { personalitySlide } from "./slides/personality";
import { quietSlide } from "./slides/quiet";
import { mixSlide, repoSlide } from "./slides/repo";
import { streakSlide } from "./slides/streak";
import { summarySlide } from "./slides/summary";
import { weekendSlide } from "./slides/weekend";
import type { SlideDef } from "./types";

/** The slides for this year, in order. Some only make sense with data behind them. */
export function buildDeck(wrap: Wrap): SlideDef[] {
  const s = wrap.stats;
  // Nothing to count: one kind slide instead of a run of empty charts.
  if (s.total === 0) return [introSlide, quietSlide, calendarSlide, personalitySlide, summarySlide];

  const deck: SlideDef[] = [introSlide, totalSlide, calendarSlide];
  if (s.longestStreak) deck.push(streakSlide);
  if (s.busiestDay && s.busiestMonth) deck.push(busiestSlide);
  deck.push(weekendSlide);
  deck.push(s.topRepo ? repoSlide : mixSlide);
  if (s.languages.length) deck.push(languagesSlide);
  deck.push(personalitySlide, summarySlide);
  return deck;
}
