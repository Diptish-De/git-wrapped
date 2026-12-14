/**
 * GitHub GraphQL client. Server only: it reads GITHUB_TOKEN and must never be imported
 * from a client component.
 */
import { YEAR } from "./year";

export type RawDay = { date: string; contributionCount: number; weekday: number };

export type RawRepoContribution = {
  repository: {
    name: string;
    isPrivate: boolean;
    primaryLanguage: { name: string; color: string | null } | null;
  };
  contributions: { totalCount: number };
};

export type RawUser = {
  login: string;
  name: string | null;
  avatarUrl: string;
  contributionsCollection: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalIssueContributions: number;
    totalPullRequestReviewContributions: number;
    restrictedContributionsCount: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: { contributionDays: RawDay[] }[];
    };
    commitContributionsByRepository: RawRepoContribution[];
  };
};

export type WrapErrorCode =
  | "invalid_login"
  | "not_found"
  | "rate_limited"
  | "no_token"
  | "upstream";

export class WrapError extends Error {
  constructor(
    public code: WrapErrorCode,
    message: string,
    public status: number,
    public retryAfter?: number,
  ) {
    super(message);
    this.name = "WrapError";
  }
}

/** GitHub logins: 1–39 chars, alphanumerics and single hyphens, no leading/trailing hyphen. */
export const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

export function normalizeLogin(input: string) {
  return input.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//i, "").replace(/\/.*$/, "");
}

const QUERY = /* GraphQL */ `
  query ($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      login
      name
      avatarUrl
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              weekday
            }
          }
        }
        commitContributionsByRepository(maxRepositories: 10) {
          repository {
            name
            isPrivate
            primaryLanguage {
              name
              color
            }
          }
          contributions {
            totalCount
          }
        }
      }
    }
  }
`;

type GraphQLResponse = {
  data?: { user: RawUser | null };
  errors?: { type?: string; message: string }[];
  message?: string;
};

export async function fetchUser(login: string, token: string): Promise<RawUser> {
  let res: Response;
  try {
    res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "git-wrapped-2026",
      },
      body: JSON.stringify({
        query: QUERY,
        variables: {
          login,
          from: `${YEAR}-01-01T00:00:00Z`,
          to: `${YEAR}-12-31T23:59:59Z`,
        },
      }),
      signal: AbortSignal.timeout(12_000),
      cache: "no-store",
    });
  } catch {
    throw new WrapError("upstream", "GitHub didn't answer in time. Try again in a moment.", 504);
  }

  const remaining = res.headers.get("x-ratelimit-remaining");
  const reset = Number(res.headers.get("x-ratelimit-reset"));
  const retryAfter =
    Number(res.headers.get("retry-after")) ||
    (reset ? Math.max(60, Math.ceil(reset - Date.now() / 1000)) : 60);

  let body: GraphQLResponse | undefined;
  try {
    body = (await res.json()) as GraphQLResponse;
  } catch {
    body = undefined;
  }

  const rateLimited =
    res.status === 429 ||
    (res.status === 403 && (remaining === "0" || /rate limit/i.test(body?.message ?? ""))) ||
    body?.errors?.some((e) => e.type === "RATE_LIMITED");

  if (rateLimited) {
    throw new WrapError(
      "rate_limited",
      "GitHub has asked us to slow down. Give it a few minutes and try again.",
      429,
      retryAfter,
    );
  }

  if (res.status === 401) {
    console.error("[git-wrapped] GitHub rejected GITHUB_TOKEN (401).");
    throw new WrapError("upstream", "We couldn't sign in to GitHub. Try again later.", 502);
  }

  if (!res.ok || !body) {
    throw new WrapError("upstream", "Something went wrong talking to GitHub. Try again in a moment.", 502);
  }

  const user = body.data?.user;
  if (!user || body.errors?.some((e) => e.type === "NOT_FOUND")) {
    throw new WrapError(
      "not_found",
      `No GitHub user called @${login}. Check the spelling and try again.`,
      404,
    );
  }
  return user;
}
