import { describe, expect, it } from "vitest";
import { note, penta } from "./voices";

describe("sound scale", () => {
  it("note() is equal-tempered around C5", () => {
    expect(note(0)).toBeCloseTo(523.25);
    expect(note(12)).toBeCloseTo(1046.5);
    expect(note(-12)).toBeCloseTo(261.63, 1);
    expect(note(9)).toBeCloseTo(880, 0);
  });

  it("penta() climbs a major pentatonic scale, one step per slide", () => {
    const steps = Array.from({ length: 12 }, (_, i) => penta(i));
    expect(steps.slice(0, 6)).toEqual([0, 2, 4, 7, 9, 12]);
    for (let i = 1; i < steps.length; i++) expect(steps[i]).toBeGreaterThan(steps[i - 1]);
    for (const s of steps) expect([0, 2, 4, 7, 9]).toContain(((s % 12) + 12) % 12);
  });

  it("every slide of the longest deck stays in a comfortable range (C4 to A5)", () => {
    const freqs = Array.from({ length: 10 }, (_, i) => note(penta(i) - 12));
    expect(Math.min(...freqs)).toBeGreaterThan(250);
    expect(Math.max(...freqs)).toBeLessThan(900);
  });
});
