import { describe, expect, it } from "vitest";
import { buildCells, cellCount, leadDays } from "./cells";
import {
  apportion,
  busiestLayout,
  calendarLayout,
  huddleLayout,
  languageLayout,
  personalityLayout,
  pixelTextLayout,
  streakLayout,
  waffleLayout,
  weekdayLayout,
  type LayoutInput,
  type LayoutResult,
  type Rect,
} from "./layouts";
import { textPixels } from "./pixelfont";

const counts = Array.from({ length: 365 }, (_, i) => (i % 3 === 0 ? 0 : (i * 7) % 11));
const levels = counts.map((c) => (c === 0 ? 0 : 1 + (c % 4)));
const cells = buildCells(2026, { counts, levels, elapsedDays: 348 });

const mobile = { w: 375, h: 740 };
const desktop = { w: 1440, h: 900 };
const slots: [string, Rect, { w: number; h: number }][] = [
  ["mobile", { x: 20, y: 180, w: 335, h: 380 }, mobile],
  ["desktop", { x: 64, y: 200, w: 1312, h: 520 }, desktop],
];

const visible = (res: LayoutResult) => res.targets.filter((t) => !t.hidden);

function inside(res: LayoutResult, rect: Rect, tol = 1) {
  for (const t of visible(res)) {
    expect(t.x).toBeGreaterThanOrEqual(rect.x - tol);
    expect(t.y).toBeGreaterThanOrEqual(rect.y - tol);
    expect(t.x + t.s).toBeLessThanOrEqual(rect.x + rect.w + tol);
    expect(t.y + t.s).toBeLessThanOrEqual(rect.y + rect.h + tol);
  }
}

function noOverlaps(res: LayoutResult) {
  const seen = new Set<string>();
  for (const t of visible(res)) {
    const key = `${Math.round(t.x)},${Math.round(t.y)}`;
    expect(seen.has(key), `two squares at ${key}`).toBe(false);
    seen.add(key);
  }
}

describe("cells", () => {
  it("2026 is 53 weeks: 371 cells, 4 leading and 2 trailing pads", () => {
    expect(leadDays(2026)).toBe(4);
    expect(cellCount(2026)).toBe(371);
    expect(cells.filter((c) => c.pad).map((c) => c.i)).toEqual([0, 1, 2, 3, 369, 370]);
    expect(cells[4].date).toBe("2026-01-01");
    expect(cells[368].date).toBe("2026-12-31");
  });

  it("marks days after the elapsed count as future", () => {
    expect(cells.find((c) => c.date === "2026-12-14")?.future).toBe(false);
    expect(cells.find((c) => c.date === "2026-12-15")?.future).toBe(true);
  });
});

describe.each(slots)("layouts on %s", (_, slot, viewport) => {
  const input: LayoutInput = { cells, slot, viewport };

  const all: [string, LayoutResult][] = [
    ["calendar", calendarLayout(input)],
    ["pixel text", pixelTextLayout(input, "1,284")],
    ["streak", streakLayout(input, { start: 40, length: 47 })],
    ["busiest", busiestLayout(input, 70, 2)],
    ["weekday", weekdayLayout(input)],
    ["waffle", waffleLayout(input, 120)],
    ["languages", languageLayout(input, [
      { name: "TypeScript", share: 0.6 },
      { name: "Go", share: 0.25 },
      { name: "Other", share: 0.15 },
    ])],
  ];

  it.each(all)("%s: one target per cell, padding hidden, inside the slot, no overlaps", (_n, res) => {
    expect(res.targets).toHaveLength(371);
    for (const i of [0, 1, 2, 3, 369, 370]) expect(res.targets[i].hidden).toBe(true);
    inside(res, slot);
    noOverlaps(res);
  });

  it("calendar shows all 365 days with month labels", () => {
    const res = calendarLayout(input);
    expect(visible(res)).toHaveLength(365);
    expect(res.labels?.length).toBeGreaterThanOrEqual(11);
  });

  it("pixel text uses k×k squares per font pixel", () => {
    const res = pixelTextLayout(input, "2026");
    const px = textPixels("2026").pixels.length;
    const n = visible(res).length;
    expect([px, px * 4, px * 9]).toContain(n);
    expect(n).toBeLessThanOrEqual(365);
  });

  it("streak puts exactly the streak days in the bar", () => {
    const res = streakLayout(input, { start: 40, length: 47 });
    const bar = res.boxes!.bar;
    const inBar = visible(res).filter((t) => t.y < bar.y + bar.h - 0.5 && t.y >= bar.y - 0.5);
    expect(inBar).toHaveLength(47);
  });

  it("busiest makes one giant square", () => {
    const res = busiestLayout(input, 70, 2);
    const giant = res.targets[70 + 4];
    expect(giant.s).toBeCloseTo(res.boxes!.giant.w);
    expect(visible(res).filter((t) => t.s > 60)).toHaveLength(1);
  });

  it("weekday towers only hold active days", () => {
    const res = weekdayLayout(input);
    expect(visible(res)).toHaveLength(counts.filter((c) => c > 0).length);
    expect(res.labels?.map((l) => l.text)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  });

  it("waffle fills exactly `bright` squares", () => {
    const res = waffleLayout(input, 120);
    const full = Math.max(...visible(res).map((t) => t.s));
    expect(visible(res).filter((t) => t.s === full)).toHaveLength(120);
  });

  it("huddle gathers every day into a disc, busiest at the heart, breathing outward", () => {
    const res = huddleLayout(input);
    expect(res.targets).toHaveLength(371);
    expect(visible(res)).toHaveLength(365);
    inside(res, slot);
    noOverlaps(res);
    const cx = slot.x + slot.w / 2;
    const cy = slot.y + slot.h / 2;
    const dist = (i: number) => {
      const t = res.targets[i];
      return Math.hypot(t.x + t.s / 2 - cx, t.y + t.s / 2 - cy);
    };
    const busiest = cells.reduce((a, b) => (b.count > a.count ? b : a));
    const quietest = cells.filter((c) => !c.pad && c.future).at(-1)!;
    expect(dist(busiest.i)).toBeLessThan(dist(quietest.i));
    expect(res.pulse![busiest.i]!).toBeLessThan(res.pulse![quietest.i]!);
    expect(res.pulse![0]).toBeNull();
  });

  it.each(["blank", "streak", "december", "weekend", "steady", "sprinter", "sidequest", "regular"] as const)(
    "personality %s stays on screen without overlaps",
    (id) => {
      const res = personalityLayout(input, id);
      expect(visible(res)).toHaveLength(365);
      inside(res, { x: 0, y: 0, w: viewport.w, h: viewport.h });
      noOverlaps(res);
    },
  );
});

describe("apportion", () => {
  it("splits exactly, favouring the largest remainders", () => {
    const parts = apportion([0.62, 0.21, 0.17], 365);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(365);
    expect(parts).toEqual([226, 77, 62]);
  });
});
