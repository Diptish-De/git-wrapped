import { describe, expect, it } from "vitest";
import type { RawRepoContribution, RawUser } from "./github";
import {
  activeDays,
  busiestDay,
  busiestMonth,
  computeStats,
  currentStreak,
  levels,
  longestStreak,
  monthTotals,
  mostActiveWeekday,
  normalizeDays,
  pickPersonality,
  SECRET_PROJECT,
  topDaysShare,
  topLanguages,
  topRepo,
  total,
  variation,
  weekendSplit,
  zeroDays,
} from "./stats";

const YEAR = 2026;
const END = "2026-12-31";

/** Build a year from { "2026-03-04": 5, ... }. */
function year(counts: Record<string, number> = {}, today = END) {
  return normalizeDays(
    Object.entries(counts).map(([date, contributionCount]) => ({ date, contributionCount, weekday: 0 })),
    YEAR,
    today,
  );
}

/** Every day from start to end (inclusive) gets `n`. */
function run(start: string, end: string, n = 1) {
  const out: Record<string, number> = {};
  for (let d = new Date(`${start}T00:00:00Z`); d <= new Date(`${end}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    out[d.toISOString().slice(0, 10)] = n;
  }
  return out;
}

const repo = (name: string, commits: number, lang: string | null, isPrivate = false): RawRepoContribution => ({
  repository: { name, isPrivate, primaryLanguage: lang ? { name: lang, color: "#123456" } : null },
  contributions: { totalCount: commits },
});

describe("normalizeDays", () => {
  it("returns exactly 365 ordered days for 2026, starting on a Thursday", () => {
    const d = year();
    expect(d).toHaveLength(365);
    expect(d[0]).toMatchObject({ date: "2026-01-01", weekday: 4, month: 0 });
    expect(d[364]).toMatchObject({ date: "2026-12-31", weekday: 4, month: 11 });
  });

  it("fills gaps with zero and marks days after today as future", () => {
    const d = year({ "2026-02-10": 3 }, "2026-12-14");
    expect(d.find((x) => x.date === "2026-02-10")?.count).toBe(3);
    expect(d.find((x) => x.date === "2026-12-14")?.future).toBe(false);
    expect(d.find((x) => x.date === "2026-12-15")?.future).toBe(true);
  });
});

describe("totals", () => {
  it("adds up contributions and active days", () => {
    const d = year({ "2026-01-05": 2, "2026-01-06": 3 });
    expect(total(d)).toBe(5);
    expect(activeDays(d)).toBe(2);
  });

  it("only counts zero days that have already happened", () => {
    const d = year({ "2026-01-01": 1 }, "2026-01-10");
    expect(zeroDays(d)).toBe(9);
  });
});

describe("longestStreak", () => {
  it("is null for an empty year", () => {
    expect(longestStreak(year())).toBeNull();
  });

  it("finds the longest run, across a month boundary", () => {
    const d = year({ ...run("2026-01-30", "2026-02-03"), ...run("2026-05-01", "2026-05-03") });
    expect(longestStreak(d)).toEqual({ length: 5, start: "2026-01-30", end: "2026-02-03" });
  });

  it("counts a streak that runs to the end of the year", () => {
    const d = year(run("2026-12-20", "2026-12-31"));
    expect(longestStreak(d)).toEqual({ length: 12, start: "2026-12-20", end: "2026-12-31" });
  });

  it("prefers the earliest when two streaks tie", () => {
    const d = year({ ...run("2026-03-01", "2026-03-03"), ...run("2026-06-01", "2026-06-03") });
    expect(longestStreak(d)?.start).toBe("2026-03-01");
  });

  it("ignores future days", () => {
    const d = year(run("2026-12-10", "2026-12-31"), "2026-12-14");
    expect(longestStreak(d)?.length).toBe(5);
  });
});

describe("currentStreak", () => {
  it("runs back from today", () => {
    const d = year(run("2026-12-10", "2026-12-14"), "2026-12-14");
    expect(currentStreak(d)).toEqual({ length: 5, start: "2026-12-10", end: "2026-12-14" });
  });

  it("isn't broken by a quiet today", () => {
    const d = year(run("2026-12-10", "2026-12-13"), "2026-12-14");
    expect(currentStreak(d)?.length).toBe(4);
  });

  it("is broken by a quiet yesterday", () => {
    const d = year(run("2026-12-01", "2026-12-12"), "2026-12-14");
    expect(currentStreak(d)).toBeNull();
  });
});

describe("busiest", () => {
  it("finds the busiest day, earliest on ties", () => {
    const d = year({ "2026-03-12": 9, "2026-07-01": 9, "2026-02-01": 4 });
    expect(busiestDay(d)).toEqual({ date: "2026-03-12", count: 9 });
  });

  it("sums months and finds the busiest", () => {
    const d = year({ "2026-03-01": 5, "2026-03-31": 5, "2026-11-30": 9 });
    expect(monthTotals(d)[2]).toBe(10);
    expect(busiestMonth(d)).toEqual({ month: 2, total: 10 });
  });

  it("returns null when nothing happened", () => {
    expect(busiestDay(year())).toBeNull();
    expect(busiestMonth(year())).toBeNull();
  });
});

describe("weekdays", () => {
  it("splits weekday and weekend", () => {
    // 2026-01-03 is a Saturday, 2026-01-05 a Monday.
    const d = year({ "2026-01-03": 3, "2026-01-05": 1 });
    expect(weekendSplit(d)).toEqual({ weekday: 1, weekend: 3, share: 0.75 });
  });

  it("finds the most active weekday", () => {
    const d = year({ "2026-01-07": 4, "2026-01-14": 4, "2026-01-05": 2 }); // two Wednesdays, a Monday
    expect(mostActiveWeekday(d)).toEqual({ weekday: 3, total: 8 });
  });

  it("has a zero share for an empty year", () => {
    expect(weekendSplit(year()).share).toBe(0);
  });
});

describe("repos and languages", () => {
  it("picks the top repo and its share of all commits", () => {
    const r = topRepo([repo("small", 10, "Go"), repo("big", 30, "TypeScript")], 60);
    expect(r).toEqual({ name: "big", isPrivate: false, commits: 30, share: 0.5, language: "TypeScript" });
  });

  it("never reveals a private repo's name", () => {
    const r = topRepo([repo("acme-secret-launch", 50, "Rust", true)], 50);
    expect(r?.name).toBe(SECRET_PROJECT);
    expect(JSON.stringify(r)).not.toContain("acme");
  });

  it("is null when there were no commits to any repo", () => {
    expect(topRepo([], 0)).toBeNull();
  });

  it("weights languages by commit count, not repo count", () => {
    const langs = topLanguages([
      repo("a", 5, "Go"),
      repo("b", 5, "Go"),
      repo("c", 90, "TypeScript"),
      repo("d", 3, null),
    ]);
    expect(langs.map((l) => l.name)).toEqual(["TypeScript", "Go"]);
    expect(langs[0].share).toBeCloseTo(0.9);
  });
});

describe("distribution", () => {
  it("measures how much the busiest 10% of days did", () => {
    // 365 elapsed days → the top 37 days. One huge day, a trickle elsewhere.
    const d = year({ ...run("2026-01-01", "2026-12-31", 1), "2026-06-01": 1000 });
    const share = topDaysShare(d);
    expect(share).toBeGreaterThan(0.7);
  });

  it("is perfectly even for a flat year", () => {
    expect(variation(year(run("2026-01-01", "2026-12-31", 2)))).toBe(0);
  });
});

describe("levels", () => {
  it("maps empty days to 0 and spreads the rest over 1–4", () => {
    const l = levels([0, 1, 2, 3, 4, 5, 6, 7, 8].map((count) => ({ count })));
    expect(l[0]).toBe(0);
    expect(new Set(l.slice(1))).toEqual(new Set([1, 2, 3, 4]));
    expect(l[8]).toBe(4);
  });

  it("is all zeros when nothing happened", () => {
    expect(levels([{ count: 0 }, { count: 0 }])).toEqual([0, 0]);
  });
});

/* ------------------------------------------------------------ personality */

const base = {
  total: 100,
  longestStreak: { length: 3, start: "2026-01-01", end: "2026-01-03" },
  busiestMonth: { month: 4, total: 40 },
  weekend: { weekday: 90, weekend: 10, share: 0.1 },
  activeDays: 60,
  elapsedDays: 365,
  variation: 2.5,
  topDaysShare: 0.4,
  repoCount: 2,
  topRepo: { name: "x", isPrivate: false, commits: 50, share: 0.8, language: null },
};

describe("pickPersonality", () => {
  it("is kind to an empty year", () => {
    expect(pickPersonality({ ...base, total: 0 }).id).toBe("blank");
  });

  it("Streak Machine at a 30-day streak", () => {
    expect(pickPersonality({ ...base, longestStreak: { length: 30, start: "", end: "" } }).id).toBe("streak");
    expect(pickPersonality({ ...base, longestStreak: { length: 29, start: "", end: "" } }).id).not.toBe("streak");
  });

  it("a long streak beats December Panic", () => {
    expect(
      pickPersonality({ ...base, longestStreak: { length: 40, start: "", end: "" }, busiestMonth: { month: 11, total: 9 } }).id,
    ).toBe("streak");
  });

  it("December Panic when December is the busiest month", () => {
    const p = pickPersonality({ ...base, busiestMonth: { month: 11, total: 77 } });
    expect(p.id).toBe("december");
    expect(p.reason).toContain("77");
  });

  it("Weekend Warrior above a 35% weekend share", () => {
    expect(pickPersonality({ ...base, weekend: { weekday: 64, weekend: 36, share: 0.36 } }).id).toBe("weekend");
    expect(pickPersonality({ ...base, weekend: { weekday: 65, weekend: 35, share: 0.35 } }).id).not.toBe("weekend");
  });

  it("Steady Hand for many active days at an even pace", () => {
    expect(pickPersonality({ ...base, activeDays: 250, variation: 0.6 }).id).toBe("steady");
  });

  it("Sprinter when the top 10% of days did more than half", () => {
    expect(pickPersonality({ ...base, topDaysShare: 0.64 }).id).toBe("sprinter");
  });

  it("Side Quester when work is spread thin", () => {
    expect(
      pickPersonality({ ...base, repoCount: 8, topRepo: { ...base.topRepo, share: 0.2 } }).id,
    ).toBe("sidequest");
  });

  it("falls back to The Regular", () => {
    expect(pickPersonality(base).id).toBe("regular");
  });
});

describe("computeStats", () => {
  const collection = (days: { date: string; contributionCount: number }[], repos: RawRepoContribution[] = []) =>
    ({
      totalCommitContributions: repos.reduce((s, r) => s + r.contributions.totalCount, 0),
      totalPullRequestContributions: 0,
      totalIssueContributions: 0,
      totalPullRequestReviewContributions: 0,
      restrictedContributionsCount: 0,
      contributionCalendar: {
        totalContributions: days.reduce((s, d) => s + d.contributionCount, 0),
        weeks: [{ contributionDays: days.map((d) => ({ ...d, weekday: 0 })) }],
      },
      commitContributionsByRepository: repos,
    }) satisfies RawUser["contributionsCollection"];

  it("handles a user with zero contributions", () => {
    const s = computeStats(year({}, "2026-12-14"), collection([]), YEAR);
    expect(s.total).toBe(0);
    expect(s.longestStreak).toBeNull();
    expect(s.busiestDay).toBeNull();
    expect(s.topRepo).toBeNull();
    expect(s.languages).toEqual([]);
    expect(s.zeroDays).toBe(348);
    expect(s.personality.id).toBe("blank");
  });

  it("puts it all together", () => {
    const days = { ...run("2026-03-01", "2026-04-15", 2), "2026-03-10": 12 };
    const s = computeStats(year(days, "2026-12-14"), collection([], [repo("app", 80, "TypeScript")]), YEAR);
    expect(s.longestStreak?.length).toBe(46);
    expect(s.busiestDay).toEqual({ date: "2026-03-10", count: 12 });
    expect(s.busiestMonth?.month).toBe(2);
    expect(s.topRepo?.name).toBe("app");
    expect(s.personality.id).toBe("streak");
  });
});
