import { describe, expect, it } from "vitest";
import { demoUser } from "./demo";
import { computeStats, normalizeDays } from "./stats";

const TODAY = "2026-12-14";
function statsFor(login: string) {
  const u = demoUser(login, 2026, TODAY);
  const c = u.contributionsCollection;
  return computeStats(normalizeDays(c.contributionCalendar.weeks.flatMap((w) => w.contributionDays), 2026, TODAY), c, 2026);
}

describe("demo personas reach every personality", () => {
  it.each([
    ["zero", "blank"],
    ["streaky", "streak"],
    ["weekender", "weekend"],
    ["panic", "december"],
    ["steady", "steady"],
    ["sprinter", "sprinter"],
  ])("%s → %s", (login, id) => {
    expect(statsFor(login).personality.id).toBe(id);
  });

  it("is deterministic per login", () => {
    expect(statsFor("someone").total).toBe(statsFor("someone").total);
  });

  it("hides the private top repo", () => {
    expect(statsFor("secret").topRepo?.name).toBe("a secret project");
  });

  it("can have contributions but no commits", () => {
    const s = statsFor("nocommits");
    expect(s.total).toBeGreaterThan(0);
    expect(s.topRepo).toBeNull();
  });

  it("never has activity after today", () => {
    const c = demoUser("demo", 2026, TODAY).contributionsCollection;
    const future = c.contributionCalendar.weeks[0].contributionDays.filter((d) => d.date > TODAY);
    expect(future.every((d) => d.contributionCount === 0)).toBe(true);
  });
});
