import { describe, expect, it } from "vitest";
import { color, contrast, themes } from "./tokens";

describe("palette contrast", () => {
  for (const [name, theme] of Object.entries(themes)) {
    it(`${name}: text on field meets WCAG AA (4.5:1)`, () => {
      expect(contrast(theme.text, theme.bg)).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: squares on their surface meet the 3:1 graphics minimum`, () => {
      const surface = "surface" in theme && theme.surface ? theme.surface : theme.bg;
      expect(contrast(theme.square, surface)).toBeGreaterThanOrEqual(3);
    });
  }

  it("rejects the two pairs we never use", () => {
    expect(contrast(color.paper, color.bubblegum)).toBeLessThan(4.5);
    expect(contrast(color.ink, color.cobalt)).toBeLessThan(4.5);
  });
});
