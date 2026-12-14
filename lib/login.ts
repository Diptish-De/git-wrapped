/** GitHub logins: 1–39 chars, alphanumerics and single hyphens, no leading/trailing hyphen. */
export const LOGIN_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

/** Accepts "@name", "name", or a pasted github.com URL. */
export function normalizeLogin(input: string) {
  return input
    .trim()
    .replace(/^@/, "")
    .replace(/^(?:https?:\/\/)?(?:www\.)?github\.com\//i, "")
    .replace(/[/?#].*$/, "");
}

export const INVALID_LOGIN_MESSAGE =
  "That doesn’t look like a GitHub username. They’re letters, numbers and single hyphens.";
