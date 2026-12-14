import type { Stats } from "./stats";
import type { WrapErrorCode } from "./github";

/** What /api/wrap returns. Compact on purpose: the calendar is two 365-long arrays. */
export type Wrap = {
  user: { login: string; name: string | null; avatarUrl: string };
  year: number;
  /** Contributions per day, Jan 1 → Dec 31. */
  counts: number[];
  /** Intensity 0–4 per day, same order. */
  levels: number[];
  stats: Stats;
  /** True when this is generated sample data (local dev without a token). */
  demo: boolean;
};

export type WrapErrorBody = { error: { code: WrapErrorCode; message: string; retryAfter?: number } };
