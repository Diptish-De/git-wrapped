/**
 * The one way the server gets a user's year: cache → GitHub (or demo data) → stats → payload.
 * Shared by /api/wrap, the share-card PNG and the link-preview image.
 */
import { HOUR, LRU } from "./cache";
import { demoUser } from "./demo";
import { fetchUser, notFoundError, rateLimitedError, WrapError } from "./github";
import { INVALID_LOGIN_MESSAGE, LOGIN_RE, normalizeLogin } from "./login";
import { computeStats, levels, normalizeDays, todayUTC } from "./stats";
import type { Wrap } from "./types";
import { YEAR } from "./year";

type Entry = { ok: true; wrap: Wrap } | { ok: false; error: WrapError };

const cache = new LRU<Entry>(500);
const inflight = new Map<string, Promise<Entry>>();

/** Demo data only when explicitly asked for, or in local dev without a token. Never silently in prod. */
export function isDemoMode() {
  if (process.env.WRAP_DEMO === "1") return true;
  return !process.env.GITHUB_TOKEN && process.env.NODE_ENV !== "production";
}

export function validateLogin(input: string) {
  const login = normalizeLogin(input);
  if (!LOGIN_RE.test(login)) {
    throw new WrapError("invalid_login", INVALID_LOGIN_MESSAGE, 400);
  }
  return login;
}

async function load(login: string): Promise<Wrap> {
  const today = todayUTC();
  const demo = isDemoMode();
  let raw;
  if (demo) {
    // Stand-ins for GitHub's failures, so the error slides can be seen without a token.
    if (/^missing/i.test(login)) throw notFoundError(login);
    if (/^slowdown/i.test(login)) throw rateLimitedError(60);
    raw = demoUser(login, YEAR, today);
  } else {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
      throw new WrapError(
        "no_token",
        "This app isn’t connected to GitHub yet. Whoever runs it needs to set GITHUB_TOKEN.",
        503,
      );
    }
    raw = await fetchUser(login, token);
  }

  const collection = raw.contributionsCollection;
  const days = normalizeDays(
    collection.contributionCalendar.weeks.flatMap((w) => w.contributionDays),
    YEAR,
    today,
  );

  return {
    user: { login: raw.login, name: raw.name, avatarUrl: raw.avatarUrl },
    year: YEAR,
    counts: days.map((d) => d.count),
    levels: levels(days),
    stats: computeStats(days, collection, YEAR),
    demo,
  };
}

/** Throws WrapError. Successful years are cached for an hour; unknown users for ten minutes. */
export async function getWrap(input: string): Promise<Wrap> {
  const login = validateLogin(input);
  const key = login.toLowerCase();

  const hit = cache.get(key);
  if (hit) {
    if (hit.ok) return hit.wrap;
    throw hit.error;
  }

  let pending = inflight.get(key);
  if (!pending) {
    pending = load(login).then(
      (wrap): Entry => ({ ok: true, wrap }),
      (error): Entry => {
        if (error instanceof WrapError) return { ok: false, error };
        console.error("[git-wrapped] unexpected error", error);
        return {
          ok: false,
          error: new WrapError("upstream", "Something went wrong on our side. Try again in a moment.", 500),
        };
      },
    );
    inflight.set(key, pending);
    pending.finally(() => inflight.delete(key));
  }

  const entry = await pending;
  if (entry.ok) {
    cache.set(key, entry, HOUR);
    return entry.wrap;
  }
  if (entry.error.code === "not_found") cache.set(key, entry, 10 * 60 * 1000);
  throw entry.error;
}
