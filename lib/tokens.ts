/**
 * Design tokens. The CSS side lives in app/globals.css (@theme); keep the two in sync.
 */

export const color = {
  cobalt: "#1F3BFF",
  bubblegum: "#FF5FA2",
  butter: "#FFE45C",
  plum: "#2A0F3D",
  mint: "#B8F2D0",
  paper: "#FAF7F0",
  ink: "#141414",
} as const;

export type ColorName = keyof typeof color;

/** One full-bleed field, the squares drawn on it, and the text that sits on it. */
export type Theme = {
  bg: string;
  square: string;
  text: string;
  /** What the squares are drawn on, when it isn't the field (the summary card). */
  surface?: string;
};

const t = (bg: ColorName, square: ColorName, text: ColorName, surface?: ColorName): Theme => ({
  bg: color[bg],
  square: color[square],
  text: color[text],
  ...(surface ? { surface: color[surface] } : {}),
});

/**
 * Every pair here is checked for WCAG AA (text ≥ 4.5:1) in lib/tokens.test.ts.
 * Paper on Bubblegum and Ink on Cobalt both fail, so they never appear together.
 */
export const themes = {
  landing: t("cobalt", "paper", "paper"),
  loading: t("plum", "butter", "paper"),
  intro: t("plum", "butter", "paper"),
  total: t("cobalt", "butter", "paper"),
  calendar: t("butter", "cobalt", "ink"),
  streak: t("bubblegum", "plum", "ink"),
  busiest: t("mint", "cobalt", "ink"),
  weekend: t("plum", "bubblegum", "paper"),
  repo: t("butter", "cobalt", "ink"),
  languages: t("cobalt", "mint", "paper"),
  personality: t("bubblegum", "plum", "ink"),
  summary: t("mint", "butter", "ink", "plum"),
  quiet: t("mint", "plum", "ink"),
  error: t("butter", "ink", "ink"),
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof themes;

/** The one spring. Everything that moves uses it (or a damped sibling for opacity). */
export const spring = { type: "spring", stiffness: 120, damping: 18 } as const;
/** Same feel, no visible overshoot: for opacity and full-bleed wipes. */
export const springSoft = { type: "spring", stiffness: 120, damping: 26 } as const;
/** Count-ups ease out and land with a tiny overshoot. */
export const countUpEase = [0.16, 1.12, 0.3, 1] as const;

/* ---------- contrast helpers (used by tests and the share card) ---------- */

function channel(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255)
  );
}

export function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
