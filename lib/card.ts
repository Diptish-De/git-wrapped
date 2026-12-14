/**
 * The share card: what it says and how it's proportioned. Used by the summary slide (DOM) and
 * by the PNG renderers (next/og), so the preview and the download agree.
 * All lengths are fractions of the card's width.
 */
import { num, plural } from "./format";
import { FUTURE_SIZE, LEVEL_SIZE, type Rect } from "./layouts";
import type { Wrap } from "./types";

export const STORY = { width: 1080, height: 1920 } as const;
export const PREVIEW = { width: 1200, height: 630 } as const;
export const STORY_RATIO = STORY.width / STORY.height;

export const CARD = {
  pad: 0.08,
  /** Footer line height. */
  footer: 0.034,
  /** Between the mini calendar and the footer. */
  footerGap: 0.05,
  /** Between the personality and the mini calendar. */
  gridGap: 0.07,
  cols: 53,
} as const;

/** The mini calendar's height, as a fraction of the card's width. */
export const cardGridHeight = ((1 - 2 * CARD.pad) / CARD.cols) * 7;

/**
 * Font size for the big total, in card percent: as large as fits the card's inner width.
 * Bricolage at full condensed width runs about 0.43 of its size per digit; commas are narrower.
 */
export function totalSize(total: string): number {
  const digits = total.replace(/\D/g, "").length;
  const commas = total.length - digits;
  const width = digits * 0.45 + commas * 0.2;
  return Math.min(52, ((1 - 2 * CARD.pad) * 100) / width);
}

/** A GitHub avatar at `size` px (demo avatars are data URIs and stay as they are). */
export const avatarAt = (url: string, size: number) =>
  url.startsWith("data:") ? url : `${url}${url.includes("?") ? "&" : "?"}s=${size}`;

export type CardData = {
  login: string;
  avatarUrl: string;
  year: number;
  total: string;
  totalLabel: string;
  stats: { label: string; value: string }[];
  personality: string;
  /** Halftone size 0–1 per calendar cell (371), or -1 for padding. */
  grid: number[];
};

export function cardData(wrap: Wrap): CardData {
  const s = wrap.stats;
  const lead = new Date(Date.UTC(wrap.year, 0, 1)).getUTCDay();
  const cells = Math.ceil((lead + wrap.counts.length) / 7) * 7;
  const grid = Array.from({ length: cells }, (_, i) => {
    const d = i - lead;
    if (d < 0 || d >= wrap.counts.length) return -1;
    return d >= s.elapsedDays ? FUTURE_SIZE : LEVEL_SIZE[wrap.levels[d]];
  });
  return {
    login: wrap.user.login,
    avatarUrl: wrap.user.avatarUrl,
    year: wrap.year,
    total: num(s.total),
    totalLabel: s.total === 1 ? "contribution" : "contributions",
    stats: [
      { label: "Longest streak", value: s.longestStreak ? plural(s.longestStreak.length, "day") : "Not yet" },
      { label: "Top language", value: s.languages[0]?.name ?? "Not yet" },
    ],
    personality: s.personality.name,
    grid,
  };
}

/** Fit a 9:16 card into `slot`, centred. */
export function fitCard(slot: Rect): Rect {
  let w = slot.w;
  let h = w / STORY_RATIO;
  if (h > slot.h) {
    h = slot.h;
    w = h * STORY_RATIO;
  }
  return { x: slot.x + (slot.w - w) / 2, y: slot.y + (slot.h - h) / 2, w, h };
}

/** Where the mini calendar sits on a card: full width inside the padding, above the footer. */
export function cardGrid(card: Rect): Rect {
  const p = CARD.pad * card.w;
  const h = cardGridHeight * card.w;
  const y = card.y + card.h - p - CARD.footer * card.w - CARD.footerGap * card.w - h;
  return { x: card.x + p, y, w: card.w - 2 * p, h };
}
