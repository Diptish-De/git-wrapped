/**
 * Seeded, made-up years for local development without a GITHUB_TOKEN.
 * Same login → same year. A few logins force a specific shape so every slide state is reachable:
 *   zero / blank   → nothing at all
 *   streaky        → a 60-day streak
 *   weekender      → mostly Saturdays and Sundays
 *   panic          → December is enormous
 *   steady         → a little bit nearly every day
 *   sprinter       → long silences, huge bursts
 *   sidequest      → lots of repos, no favourite
 *   secret         → top repo is private
 *   nocommits      → PRs and reviews only, no commits
 * And two that fail like GitHub would (see lib/wrap.ts): missing… → not found, slowdown… → rate limited.
 */
import type { RawRepoContribution, RawUser } from "./github";
import { isoDate } from "./format";

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Persona =
  | "zero"
  | "streaky"
  | "weekender"
  | "panic"
  | "steady"
  | "sprinter"
  | "sidequest"
  | "secret"
  | "nocommits"
  | "normal";

function personaFor(login: string): Persona {
  const l = login.toLowerCase();
  if (l.includes("zero") || l.includes("blank")) return "zero";
  for (const p of ["streaky", "weekender", "panic", "steady", "sprinter", "sidequest", "secret", "nocommits"] as const) {
    if (l.includes(p)) return p;
  }
  return "normal";
}

const LANGS = [
  { name: "TypeScript", color: "#3178c6" },
  { name: "Rust", color: "#dea584" },
  { name: "Python", color: "#3572A5" },
  { name: "Go", color: "#00ADD8" },
  { name: "CSS", color: "#663399" },
  { name: "Swift", color: "#F05138" },
  { name: "Shell", color: "#89e051" },
];

const REPO_NAMES = [
  "dotfiles", "side-project-final-v2", "tiny-ui", "weekend-thing", "api-gateway", "blog",
  "notes", "hackathon-2026", "game-jam", "cli-tools", "infra", "playground",
];

/** A square-pixel identicon as an SVG data URI. On brand, and nobody's real face. */
function avatar(login: string) {
  const r = rng(hash(login) ^ 0x9e3779b9);
  const cells: string[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (r() > 0.45) {
        cells.push(`<rect x="${x}" y="${y}" width="1" height="1"/>`);
        if (x < 2) cells.push(`<rect x="${4 - x}" y="${y}" width="1" height="1"/>`);
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 7 7" width="420" height="420" shape-rendering="crispEdges"><rect x="-1" y="-1" width="7" height="7" fill="#FFE45C"/><g fill="#1F3BFF">${cells.join("")}</g></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

export function demoUser(login: string, year: number, today: string): RawUser {
  const persona = personaFor(login);
  const r = rng(hash(login.toLowerCase()));
  const days: { date: string; contributionCount: number; weekday: number }[] = [];

  // A random 35–55 day streak somewhere in spring for the "normal" persona.
  const streakStart = 60 + Math.floor(r() * 60);
  const streakLen = 18 + Math.floor(r() * 30);

  let i = 0;
  for (let d = new Date(Date.UTC(year, 0, 1)); d.getUTCFullYear() === year; d.setUTCDate(d.getUTCDate() + 1), i++) {
    const date = isoDate(d);
    const weekday = d.getUTCDay();
    const month = d.getUTCMonth();
    const weekend = weekday === 0 || weekday === 6;
    let c = 0;

    if (date > today) {
      c = 0;
    } else if (persona === "zero") {
      c = 0;
    } else if (persona === "streaky") {
      if (i >= 120 && i < 180) c = 1 + Math.floor(r() * 6);
      else c = r() < 0.35 ? Math.floor(r() * 5) : 0;
    } else if (persona === "weekender") {
      c = weekend ? (r() < 0.85 ? 2 + Math.floor(r() * 12) : 0) : r() < 0.25 ? Math.floor(r() * 3) : 0;
    } else if (persona === "panic") {
      c = month === 11 ? 4 + Math.floor(r() * 18) : r() < 0.3 ? Math.floor(r() * 4) : 0;
    } else if (persona === "steady") {
      c = r() < 0.82 ? 2 + Math.floor(r() * 3) : 0;
    } else if (persona === "sprinter") {
      const burst = Math.floor(i / 30) % 3 === 0 && i % 30 < 6;
      c = burst ? 10 + Math.floor(r() * 30) : r() < 0.12 ? 1 : 0;
    } else {
      const inStreak = i >= streakStart && i < streakStart + streakLen;
      const p = inStreak ? 1 : weekend ? 0.18 : 0.55;
      c = r() < p ? 1 + Math.floor(r() * r() * (weekend ? 6 : 14)) : 0;
      if (r() < 0.01) c += 20 + Math.floor(r() * 25); // the odd huge day
    }
    days.push({ date, contributionCount: c, weekday });
  }

  const total = days.reduce((s, d) => s + d.contributionCount, 0);
  const commits = persona === "nocommits" ? 0 : Math.round(total * 0.72);
  const prs = persona === "nocommits" ? Math.round(total * 0.4) : Math.round(total * 0.12);
  const reviews = persona === "nocommits" ? Math.round(total * 0.45) : Math.round(total * 0.1);
  const issues = Math.max(0, total - commits - prs - reviews);

  const repoCount = persona === "sidequest" ? 10 : 3 + Math.floor(r() * 5);
  const weights = Array.from({ length: repoCount }, (_, k) =>
    persona === "sidequest" ? 1 + r() * 0.6 : Math.pow(0.45 + r() * 0.2, k),
  );
  const wsum = weights.reduce((a, b) => a + b, 0);
  const names = [...REPO_NAMES].sort(() => r() - 0.5);
  const repos: RawRepoContribution[] =
    commits === 0
      ? []
      : weights
          .map((w, k) => ({
            repository: {
              name: names[k % names.length],
              isPrivate: persona === "secret" ? k === 0 : r() < 0.15 && k > 0,
              primaryLanguage: r() < 0.92 ? LANGS[Math.floor(r() * LANGS.length)] : null,
            },
            contributions: { totalCount: Math.max(1, Math.round((commits * w) / wsum)) },
          }))
          .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount);

  return {
    login,
    name: null,
    avatarUrl: avatar(login),
    contributionsCollection: {
      totalCommitContributions: commits,
      totalPullRequestContributions: prs,
      totalIssueContributions: issues,
      totalPullRequestReviewContributions: reviews,
      restrictedContributionsCount: 0,
      contributionCalendar: {
        totalContributions: total,
        weeks: [{ contributionDays: days }],
      },
      commitContributionsByRepository: repos,
    },
  };
}
