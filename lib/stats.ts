/**
 * Pure functions that turn a year of contribution days into the numbers the story tells.
 * No I/O, no Date.now(): "today" is always passed in, so everything is testable.
 */
import { MONTHS, num, parseDate, pct, isoDate } from "./format";
import type { RawDay, RawRepoContribution, RawUser } from "./github";

export type Day = {
  date: string;
  count: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
  /** 0 = January */
  month: number;
  /** After "today": exists in the calendar but hasn't happened yet. */
  future: boolean;
};

export type Streak = { length: number; start: string; end: string };

export type RepoStat = {
  /** Private repos are always "a secret project". The real name never leaves the server. */
  name: string;
  isPrivate: boolean;
  commits: number;
  share: number;
  language: string | null;
};

export type LanguageStat = { name: string; color: string | null; commits: number; share: number };

export type PersonalityId =
  | "blank"
  | "streak"
  | "december"
  | "weekend"
  | "steady"
  | "sprinter"
  | "sidequest"
  | "regular";

export type Personality = { id: PersonalityId; name: string; line: string; reason: string };

export type Stats = {
  year: number;
  total: number;
  breakdown: {
    commits: number;
    pullRequests: number;
    issues: number;
    reviews: number;
    restricted: number;
  };
  elapsedDays: number;
  activeDays: number;
  zeroDays: number;
  longestStreak: Streak | null;
  currentStreak: Streak | null;
  busiestDay: { date: string; count: number } | null;
  months: number[];
  busiestMonth: { month: number; total: number } | null;
  weekdays: number[];
  weekend: { weekday: number; weekend: number; share: number };
  mostActiveWeekday: { weekday: number; total: number } | null;
  topRepo: RepoStat | null;
  repoCount: number;
  languages: LanguageStat[];
  /** Share of all contributions made on the busiest 10% of elapsed days. */
  topDaysShare: number;
  /** Coefficient of variation of daily counts over elapsed days. 0 = perfectly even. */
  variation: number;
  personality: Personality;
};

export const SECRET_PROJECT = "a secret project";

/* ------------------------------------------------------------------ days */

/**
 * Flatten GitHub's weeks into exactly one entry per day of `year`, in order.
 * Missing days are filled with 0 so a partial response can't shift the calendar.
 */
export function normalizeDays(raw: RawDay[], year: number, today: string): Day[] {
  const counts = new Map(raw.map((d) => [d.date, d.contributionCount]));
  const days: Day[] = [];
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1)) {
    const date = isoDate(d);
    days.push({
      date,
      count: Math.max(0, counts.get(date) ?? 0),
      weekday: d.getUTCDay(),
      month: d.getUTCMonth(),
      future: date > today,
    });
  }
  return days;
}

export const elapsed = (days: Day[]) => days.filter((d) => !d.future);

export const total = (days: Day[]) => days.reduce((s, d) => s + d.count, 0);

export const activeDays = (days: Day[]) => days.filter((d) => d.count > 0).length;

/** Elapsed days with nothing on them. Future days don't count against you. */
export const zeroDays = (days: Day[]) => elapsed(days).filter((d) => d.count === 0).length;

/* --------------------------------------------------------------- streaks */

/** Longest run of consecutive days with ≥1 contribution. Ties go to the earliest. */
export function longestStreak(days: Day[]): Streak | null {
  let best: Streak | null = null;
  let start = -1;
  const past = elapsed(days);
  for (let i = 0; i <= past.length; i++) {
    const on = i < past.length && past[i].count > 0;
    if (on && start < 0) start = i;
    if (!on && start >= 0) {
      const length = i - start;
      if (!best || length > best.length) {
        best = { length, start: past[start].date, end: past[i - 1].date };
      }
      start = -1;
    }
  }
  return best;
}

/**
 * The streak still running as of today. Like GitHub, a quiet *today* doesn't break it yet:
 * if today is empty we count back from yesterday.
 */
export function currentStreak(days: Day[]): Streak | null {
  const past = elapsed(days);
  let end = past.length - 1;
  if (end >= 0 && past[end].count === 0) end--;
  let i = end;
  while (i >= 0 && past[i].count > 0) i--;
  const length = end - i;
  return length > 0 ? { length, start: past[i + 1].date, end: past[end].date } : null;
}

/* -------------------------------------------------------------- busiest */

export function busiestDay(days: Day[]) {
  let best: Day | null = null;
  for (const d of days) if (d.count > 0 && (!best || d.count > best.count)) best = d;
  return best ? { date: best.date, count: best.count } : null;
}

export function monthTotals(days: Day[]) {
  const months = Array<number>(12).fill(0);
  for (const d of days) months[d.month] += d.count;
  return months;
}

export function busiestMonth(days: Day[]) {
  const months = monthTotals(days);
  let best = -1;
  months.forEach((t, m) => {
    if (t > 0 && (best < 0 || t > months[best])) best = m;
  });
  return best < 0 ? null : { month: best, total: months[best] };
}

/* -------------------------------------------------------------- weekdays */

export function weekdayTotals(days: Day[]) {
  const w = Array<number>(7).fill(0);
  for (const d of days) w[d.weekday] += d.count;
  return w;
}

export function weekendSplit(days: Day[]) {
  const w = weekdayTotals(days);
  const weekend = w[0] + w[6];
  const all = w.reduce((a, b) => a + b, 0);
  return { weekday: all - weekend, weekend, share: all ? weekend / all : 0 };
}

export function mostActiveWeekday(days: Day[]) {
  const w = weekdayTotals(days);
  let best = -1;
  // Monday-first so a Sunday tie doesn't win just by being index 0.
  for (const i of [1, 2, 3, 4, 5, 6, 0]) if (w[i] > 0 && (best < 0 || w[i] > w[best])) best = i;
  return best < 0 ? null : { weekday: best, total: w[best] };
}

/* ------------------------------------------------------- repos + languages */

export function topRepo(repos: RawRepoContribution[], totalCommits: number): RepoStat | null {
  const sorted = [...repos]
    .filter((r) => r.contributions.totalCount > 0)
    .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount);
  const top = sorted[0];
  if (!top) return null;
  const commits = top.contributions.totalCount;
  const denominator = Math.max(totalCommits, sorted.reduce((s, r) => s + r.contributions.totalCount, 0));
  return {
    name: top.repository.isPrivate ? SECRET_PROJECT : top.repository.name,
    isPrivate: top.repository.isPrivate,
    commits,
    share: denominator ? commits / denominator : 0,
    language: top.repository.primaryLanguage?.name ?? null,
  };
}

/** Languages weighted by how many commits went into repos written in them. */
export function topLanguages(repos: RawRepoContribution[]): LanguageStat[] {
  const by = new Map<string, LanguageStat>();
  for (const r of repos) {
    const lang = r.repository.primaryLanguage;
    const commits = r.contributions.totalCount;
    if (!lang || commits <= 0) continue;
    const cur = by.get(lang.name) ?? { name: lang.name, color: lang.color, commits: 0, share: 0 };
    cur.commits += commits;
    by.set(lang.name, cur);
  }
  const list = [...by.values()].sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name));
  const sum = list.reduce((s, l) => s + l.commits, 0);
  return list.map((l) => ({ ...l, share: sum ? l.commits / sum : 0 }));
}

/* ---------------------------------------------------------- distribution */

/** How much of the year's work happened on its busiest 10% of days. */
export function topDaysShare(days: Day[]) {
  const past = elapsed(days);
  const sum = total(past);
  if (!sum) return 0;
  const n = Math.max(1, Math.ceil(past.length * 0.1));
  const top = past.map((d) => d.count).sort((a, b) => b - a).slice(0, n);
  return top.reduce((a, b) => a + b, 0) / sum;
}

/** Coefficient of variation (σ / μ) of daily counts over elapsed days. */
export function variation(days: Day[]) {
  const past = elapsed(days);
  if (!past.length) return 0;
  const mean = total(past) / past.length;
  if (!mean) return 0;
  const variance = past.reduce((s, d) => s + (d.count - mean) ** 2, 0) / past.length;
  return Math.sqrt(variance) / mean;
}

/**
 * Intensity levels 0–4, like GitHub's: 0 is empty, then quartiles of the non-zero days,
 * so a quiet year and a busy year both use the full range.
 */
export function levels(days: { count: number }[]): number[] {
  const nonzero = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  if (!nonzero.length) return days.map(() => 0);
  const q = (p: number) => nonzero[Math.min(nonzero.length - 1, Math.floor(p * nonzero.length))];
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  return days.map(({ count: c }) => (c <= 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4));
}

/* ----------------------------------------------------------- personality */

type PersonalityInput = Pick<
  Stats,
  | "total"
  | "longestStreak"
  | "busiestMonth"
  | "weekend"
  | "activeDays"
  | "elapsedDays"
  | "variation"
  | "topDaysShare"
  | "repoCount"
  | "topRepo"
>;

/** Thresholds, named so the tests and the copy agree. */
export const RULES = {
  streakDays: 30,
  weekendShare: 0.35,
  sprinterShare: 0.5,
  steadyActiveShare: 0.5,
  steadyVariation: 1,
  sideQuestRepos: 5,
  sideQuestTopShare: 0.35,
} as const;

/**
 * First matching rule wins. Order is deliberate: a long streak is an achievement and beats
 * the December joke; the December joke beats the softer, more common reads.
 */
export function pickPersonality(s: PersonalityInput): Personality {
  const activeShare = s.elapsedDays ? s.activeDays / s.elapsedDays : 0;

  if (s.total === 0) {
    return {
      id: "blank",
      name: "The Blank Canvas",
      line: "A whole year of untouched potential. Very zen.",
      reason: "Zero contributions. Your keyboard had a lovely, restful year.",
    };
  }
  if (s.longestStreak && s.longestStreak.length >= RULES.streakDays) {
    return {
      id: "streak",
      name: "Streak Machine",
      line: "You treat your contribution graph like a houseplant. Watered daily, no excuses.",
      reason: `Your longest streak ran ${num(s.longestStreak.length)} days without a break.`,
    };
  }
  if (s.busiestMonth?.month === 11) {
    return {
      id: "december",
      name: "December Panic",
      line: "Eleven months of vibes, then one month of deadlines.",
      reason: `December was your busiest month, with ${num(s.busiestMonth.total)} contributions.`,
    };
  }
  if (s.weekend.share > RULES.weekendShare) {
    return {
      id: "weekend",
      name: "Weekend Warrior",
      line: "Weekdays are for meetings. Weekends are for shipping.",
      reason: `${pct(s.weekend.share)}% of your contributions landed on a Saturday or Sunday.`,
    };
  }
  if (activeShare >= RULES.steadyActiveShare && s.variation <= RULES.steadyVariation) {
    return {
      id: "steady",
      name: "Steady Hand",
      line: "No drama, no heroics. Just a calm, steady drip of good work.",
      reason: `You showed up on ${pct(activeShare)}% of days, at a remarkably even pace.`,
    };
  }
  if (s.topDaysShare > RULES.sprinterShare) {
    return {
      id: "sprinter",
      name: "Sprinter",
      line: "Long stretches of quiet, then you sprint like the building’s on fire.",
      reason: `Your busiest tenth of days did ${pct(s.topDaysShare)}% of the work.`,
    };
  }
  if (s.repoCount >= RULES.sideQuestRepos && s.topRepo && s.topRepo.share < RULES.sideQuestTopShare) {
    return {
      id: "sidequest",
      name: "Side Quester",
      line: "Why finish one project when you could start six?",
      reason: `Your commits were spread across ${num(s.repoCount)} repos, and none of them got the majority.`,
    };
  }
  return {
    id: "regular",
    name: "The Regular",
    line: "You showed up, did the work, went home. Honestly? Iconic.",
    reason: `${num(s.activeDays)} active days, ${num(s.total)} contributions. Solid.`,
  };
}

/* ---------------------------------------------------------------- all in */

export function computeStats(
  days: Day[],
  collection: RawUser["contributionsCollection"],
  year: number,
): Stats {
  const repos = collection.commitContributionsByRepository;
  const past = elapsed(days);
  const base = {
    year,
    total: total(days),
    breakdown: {
      commits: collection.totalCommitContributions,
      pullRequests: collection.totalPullRequestContributions,
      issues: collection.totalIssueContributions,
      reviews: collection.totalPullRequestReviewContributions,
      restricted: collection.restrictedContributionsCount,
    },
    elapsedDays: past.length,
    activeDays: activeDays(days),
    zeroDays: zeroDays(days),
    longestStreak: longestStreak(days),
    currentStreak: currentStreak(days),
    busiestDay: busiestDay(days),
    months: monthTotals(days),
    busiestMonth: busiestMonth(days),
    weekdays: weekdayTotals(days),
    weekend: weekendSplit(days),
    mostActiveWeekday: mostActiveWeekday(days),
    topRepo: topRepo(repos, collection.totalCommitContributions),
    repoCount: repos.filter((r) => r.contributions.totalCount > 0).length,
    languages: topLanguages(repos),
    topDaysShare: topDaysShare(days),
    variation: variation(days),
  };
  return { ...base, personality: pickPersonality(base) };
}

/** Today's date as YYYY-MM-DD in UTC. The only impure helper, kept at the edge. */
export function todayUTC(now = new Date()) {
  return isoDate(now);
}

export const monthName = (m: number) => MONTHS[m];
export { parseDate };
