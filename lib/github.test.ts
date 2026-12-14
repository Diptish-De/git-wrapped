import { describe, expect, it } from "vitest";
import { LOGIN_RE, normalizeLogin } from "./github";

describe("logins", () => {
  it("accepts real GitHub logins", () => {
    for (const ok of ["a", "torvalds", "some-user", "x1-y2-z3", "a".repeat(39)]) {
      expect(LOGIN_RE.test(ok)).toBe(true);
    }
  });
  it("rejects things GitHub would never allow", () => {
    for (const bad of ["", "-lead", "trail-", "dou--ble", "has space", "a".repeat(40), "emoji🙂"]) {
      expect(LOGIN_RE.test(bad)).toBe(false);
    }
  });
  it("cleans up pasted input", () => {
    expect(normalizeLogin("  @octocat ")).toBe("octocat");
    expect(normalizeLogin("https://github.com/octocat/repo")).toBe("octocat");
  });
});
