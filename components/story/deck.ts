import type { Wrap } from "@/lib/types";
import { calendarSlide, introSlide, totalSlide } from "./slides/opening";
import type { SlideDef } from "./types";

/** The slides for this year, in order. Some only make sense with data behind them. */
export function buildDeck(wrap: Wrap): SlideDef[] {
  void wrap;
  return [introSlide, totalSlide, calendarSlide];
}
