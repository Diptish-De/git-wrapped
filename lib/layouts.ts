/**
 * Where every square goes on every slide.
 *
 * Each function receives the slide's "slot" (a rectangle the slide's DOM reserved, in viewport
 * pixels) and returns one Target per cell. The Field springs each square to its target, so a
 * slide change *is* the squares physically rearranging. Pure and deterministic: tested in
 * layouts.test.ts.
 *
 * Halftone rule: a day's intensity is the *size* of its square, always drawn in full colour.
 * Partial opacity is only for pushing things into the background, never for data, so squares
 * never blend into muddy in-between colours.
 */
import type { Cell } from "./cells";
import { textPixels } from "./pixelfont";
import type { PersonalityId } from "./stats";

export type Rect = { x: number; y: number; w: number; h: number };

/** x/y: top-left in viewport px. s: square size in px. o: opacity. d: delay (s). */
export type Target = { x: number; y: number; s: number; o: number; d: number; hidden?: boolean };

export type Label = {
  key: string;
  text: string;
  x: number;
  y: number;
  /** Width the label may use (for centring under a column). */
  w?: number;
  align?: "start" | "center";
  strong?: boolean;
};

export type LayoutResult = {
  targets: Target[];
  labels?: Label[];
  boxes?: Record<string, Rect>;
  /** Per-square delays (s) for a breathing pulse; null squares hold still. */
  pulse?: (number | null)[];
};

export type LayoutInput = { cells: Cell[]; slot: Rect; viewport: { w: number; h: number } };

/** Square size (as a share of a full square) for intensity levels 0–4. */
export const LEVEL_SIZE = [0.3, 0.52, 0.7, 0.86, 1];
export const FUTURE_SIZE = 0.18;
/** Fraction of each pitch that is gap. */
export const GAP = 0.2;
/** Seconds over which a layout's squares set off, in order. */
const SPREAD = 0.55;
/** Opacity for things pushed into the background. */
export const DIM = 0.32;

export const levelSize = (c: Cell) => (c.future ? FUTURE_SIZE : LEVEL_SIZE[c.level]);

const r = (n: number) => Math.round(n * 2) / 2;
const fullSize = (pitch: number) => Math.max(1, pitch * (1 - GAP));

/** A square in the grid cell at (x, y), shrunk to `scale` around the cell's centre. */
function place(x: number, y: number, pitch: number, scale: number, o: number, d: number): Target {
  const full = fullSize(pitch);
  const s = Math.max(1, full * scale);
  const inset = (full - s) / 2;
  return { x: r(x + inset), y: r(y + inset), s, o, d };
}

function hidden(): Target {
  return { x: 0, y: 0, s: 0, o: 0, d: 0, hidden: true };
}

const realDays = (cells: Cell[]) => cells.filter((c) => !c.pad);

/* ------------------------------------------------------------------ calendar */

type CalendarOpts = {
  /** Force a number of bands (rows of weeks). Default: as few as give decent squares. */
  bands?: number;
  labels?: boolean;
  maxPitch?: number;
  /** Background emphasis (default 1; future days are dimmed). */
  opacity?: (c: Cell) => number;
  /** Override the halftone size. */
  scale?: (c: Cell) => number;
  /** Cells to leave out (they're somewhere else on this slide). */
  skip?: Set<number>;
  delay?: (c: Cell) => number;
  valign?: "center" | "start" | "end";
  align?: "center" | "start";
};

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The real calendar: weeks as columns, days as rows. Wraps into bands when the slot is narrow. */
export function calendarLayout({ cells, slot }: LayoutInput, opts: CalendarOpts = {}): LayoutResult {
  const weeks = Math.ceil(cells.length / 7);
  const showLabels = opts.labels !== false;
  const labelH = showLabels ? 20 : 0;
  const maxPitch = opts.maxPitch ?? 34;

  const fit = (bands: number) => {
    const perBand = Math.ceil(weeks / bands);
    const byW = slot.w / perBand;
    const byH = (slot.h - bands * labelH) / (7 * bands + (bands - 1) * 1.1);
    return { bands, perBand, pitch: Math.min(byW, byH, maxPitch) };
  };
  // One long strip is the real thing; only wrap when it buys much bigger squares.
  const best = opts.bands
    ? fit(opts.bands)
    : [1, 2, 3, 4].map(fit).reduce((a, b) => (b.pitch > a.pitch * 1.35 ? b : a));
  const { bands, perBand, pitch } = best;
  const bandGap = bands > 1 ? pitch * 1.1 : 0;
  const bandH = labelH + 7 * pitch;
  const gridW = perBand * pitch;
  const gridH = bands * bandH + (bands - 1) * bandGap;
  const x0 = opts.align === "start" ? slot.x : slot.x + (slot.w - gridW) / 2;
  const valign = opts.valign ?? "center";
  const y0 =
    valign === "start" ? slot.y : valign === "end" ? slot.y + slot.h - gridH : slot.y + (slot.h - gridH) / 2;
  const n = cells.length;

  const targets = cells.map((c) => {
    if (c.pad || opts.skip?.has(c.i)) return hidden();
    const band = Math.floor(c.week / perBand);
    const col = c.week - band * perBand;
    return place(
      x0 + col * pitch,
      y0 + band * (bandH + bandGap) + labelH + c.weekday * pitch,
      pitch,
      opts.scale ? opts.scale(c) : levelSize(c),
      opts.opacity ? opts.opacity(c) : c.future ? 0.55 : 1,
      opts.delay ? opts.delay(c) : (c.i / n) * SPREAD,
    );
  });

  const labels: Label[] = [];
  if (showLabels) {
    for (let m = 0; m < 12; m++) {
      const first = cells.find((c) => c.month === m);
      if (!first) continue;
      // Label the first column that is mostly this month.
      const week = first.weekday > 3 ? first.week + 1 : first.week;
      let band = Math.floor(week / perBand);
      let col = week - band * perBand;
      if (col > perBand - 2 && bands > 1) {
        band += 1;
        col = 0;
      }
      if (band >= bands || col > perBand - 2) continue;
      labels.push({ key: `m${m}`, text: MONTH_LABELS[m], x: x0 + col * pitch, y: y0 + band * (bandH + bandGap) });
    }
  }
  return { targets, labels, boxes: { grid: { x: x0, y: y0, w: gridW, h: gridH } } };
}

/* ---------------------------------------------------------------- pixel text */

type TextOpts = {
  maxPitch?: number;
  align?: "center" | "start";
  valign?: "center" | "start" | "end";
  /** Line spacing in font pixels when `text` is several lines. */
  leading?: number;
};

/**
 * Spell `text` in the pixel font, built from the year's own days in date order. Each font pixel
 * is a k×k block of squares, k as large as the 365 days allow. Several lines stack, centred.
 */
export function pixelTextLayout(
  { cells, slot }: LayoutInput,
  text: string | string[],
  opts: TextOpts = {},
): LayoutResult {
  const days = realDays(cells);
  const lines = (Array.isArray(text) ? text : [text]).map((t) => textPixels(t));
  const leading = opts.leading ?? 2;
  const widest = Math.max(...lines.map((l) => l.width));
  const px = {
    width: widest,
    height: lines.length * lines[0].height + (lines.length - 1) * leading,
    pixels: lines.flatMap((l, n) =>
      l.pixels.map((p) => ({
        x: p.x + Math.floor((widest - l.width) / 2),
        y: p.y + n * (l.height + leading),
      })),
    ),
  };
  let k = 3;
  while (k > 1 && px.pixels.length * k * k > days.length) k--;

  const cols = px.width * k;
  const rows = px.height * k;
  const pitch = Math.min(slot.w / cols, slot.h / rows, opts.maxPitch ?? 60);
  const w = cols * pitch;
  const h = rows * pitch;
  const x0 = opts.align === "start" ? slot.x : slot.x + (slot.w - w) / 2;
  const valign = opts.valign ?? "center";
  const y0 = valign === "start" ? slot.y : valign === "end" ? slot.y + slot.h - h : slot.y + (slot.h - h) / 2;

  const subs: { cx: number; cy: number }[] = [];
  for (const p of px.pixels) {
    for (let dx = 0; dx < k; dx++) for (let dy = 0; dy < k; dy++) subs.push({ cx: p.x * k + dx, cy: p.y * k + dy });
  }
  // Build line by line, left to right, like handwriting.
  const lineH = (lines[0].height + leading) * k;
  subs.sort((a, b) => Math.floor(a.cy / lineH) - Math.floor(b.cy / lineH) || a.cx - b.cx || a.cy - b.cy);

  const slotOf = new Map<number, number>();
  days.forEach((c, j) => {
    if (j < subs.length) slotOf.set(c.i, j);
  });

  const targets = cells.map((c) => {
    const j = slotOf.get(c.i);
    if (j === undefined) return hidden();
    const sub = subs[j];
    // A floor on size so the number always reads; busier days are bigger.
    return place(x0 + sub.cx * pitch, y0 + sub.cy * pitch, pitch, 0.6 + 0.4 * (c.level / 4), 1, (j / subs.length) * SPREAD);
  });
  return { targets, boxes: { text: { x: x0, y: y0, w, h } } };
}

/* ------------------------------------------------------------------ streak */

/**
 * The streak's days leave the calendar and line up as one long bar (snaking if it has to);
 * the rest of the year shrinks to a faint strip underneath, with a hole where the streak was.
 */
export function streakLayout(input: LayoutInput, streak: { start: number; length: number }): LayoutResult {
  const { cells, slot } = input;
  const inStreak = (c: Cell) => !c.pad && c.day >= streak.start && c.day < streak.start + streak.length;
  const skip = new Set(cells.filter(inStreak).map((c) => c.i));

  const stripPitch = Math.min(16, slot.w / 53);
  const stripH = stripPitch * 7;
  const gap = Math.max(18, slot.h * 0.06);

  // The bar: as few rows as possible while the squares stay a decent size.
  const area = { w: slot.w, h: slot.h - stripH - gap };
  const L = streak.length;
  const minPitch = Math.max(14, Math.min(28, area.w / 22));
  let C = L;
  let pitch = Math.min(area.w / L, area.h, 48);
  for (let rows = 1; rows <= L; rows++) {
    const c = Math.ceil(L / rows);
    const p = Math.min(area.w / c, area.h / rows, 48);
    C = c;
    pitch = p;
    if (p >= minPitch || rows * p * 1.02 >= area.h) break;
  }
  const R = Math.ceil(L / C);

  // Bar, gap, strip: one group, centred in the slot.
  const groupH = R * pitch + gap + stripH;
  const top = slot.y + Math.max(0, (slot.h - groupH) / 2);
  const x0 = slot.x;
  const y0 = top;

  const mini = calendarLayout(
    { ...input, slot: { x: slot.x, y: top + R * pitch + gap, w: slot.w, h: stripH } },
    { bands: 1, labels: false, maxPitch: 16, skip, opacity: () => DIM, delay: () => 0, align: "start", valign: "start" },
  );

  const targets = mini.targets.map((t, i) => {
    const c = cells[i];
    if (!inStreak(c)) return t;
    const j = c.day - streak.start;
    const row = Math.floor(j / C);
    const col = row % 2 === 0 ? j % C : C - 1 - (j % C);
    return place(x0 + col * pitch, y0 + row * pitch, pitch, 0.62 + 0.38 * (c.level / 4), 1, 0.05 + (j / L) * 0.7);
  });
  return { targets, boxes: { bar: { x: x0, y: y0, w: C * pitch, h: R * pitch }, strip: mini.boxes!.grid } };
}

/* ----------------------------------------------------------------- busiest */

const MONTH_INITIALS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];

/**
 * The busiest day becomes one giant square (its number sits inside it). Every other day files
 * into its month's column, busiest at the bottom; the busiest month stays lit.
 */
export function busiestLayout(input: LayoutInput, busiestDay: number, busiestMonth: number): LayoutResult {
  const { cells, slot } = input;
  const landscape = slot.w > slot.h * 1.3;
  const labelH = 22;
  const gap = Math.max(20, Math.min(slot.w, slot.h) * 0.06);

  let giant: Rect;
  let chart: Rect;
  if (landscape) {
    const G = Math.min(slot.h, slot.w * 0.42);
    giant = { x: slot.x, y: slot.y + (slot.h - G) / 2, w: G, h: G };
    chart = { x: slot.x + G + gap * 2, y: slot.y, w: slot.w - G - gap * 2, h: slot.h };
  } else {
    const G = Math.min(slot.w * 0.62, slot.h * 0.5);
    giant = { x: slot.x, y: slot.y, w: G, h: G };
    chart = { x: slot.x, y: slot.y + G + gap, w: slot.w, h: slot.h - G - gap };
  }

  const SUB = 2;
  const ROWS = 16;
  const GAPC = 0.9;
  const unitsW = 12 * SUB + 11 * GAPC;
  const pitch = Math.min(chart.w / unitsW, (chart.h - labelH) / ROWS, 30);
  const chartW = unitsW * pitch;
  const cx0 = chart.x + (landscape ? (chart.w - chartW) / 2 : 0);
  const base = chart.y + chart.h - labelH; // bottom of the columns

  const byMonth: Cell[][] = Array.from({ length: 12 }, () => []);
  for (const c of cells) if (!c.pad && c.day !== busiestDay) byMonth[c.month].push(c);

  const pos = new Map<number, Target>();
  const labels: Label[] = [];
  byMonth.forEach((list, m) => {
    const sorted = [...list].sort((a, b) => b.count - a.count || a.day - b.day);
    const mx = cx0 + m * (SUB + GAPC) * pitch;
    const lit = m === busiestMonth;
    sorted.forEach((c, j) => {
      pos.set(
        c.i,
        place(
          mx + (j % SUB) * pitch,
          base - (Math.floor(j / SUB) + 1) * pitch,
          pitch,
          levelSize(c),
          lit ? 1 : DIM,
          0.1 + (m / 12) * SPREAD + (j / 40) * 0.15,
        ),
      );
    });
    labels.push({ key: `m${m}`, text: MONTH_INITIALS[m], x: mx, y: base + 4, w: SUB * pitch, align: "center", strong: lit });
  });

  const targets = cells.map((c) => {
    if (c.pad) return hidden();
    if (c.day === busiestDay) return { x: r(giant.x), y: r(giant.y), s: giant.w, o: 1, d: 0 };
    return pos.get(c.i) ?? hidden();
  });
  return { targets, labels, boxes: { giant, chart: { x: cx0, y: chart.y, w: chartW, h: chart.h } } };
}

/* ----------------------------------------------------------------- weekdays */

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first, so the weekend sits together at the end
const WEEK_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Seven towers, one per weekday. Only days you actually contributed stack up, so a tower's
 * height is how many of that weekday you showed up on. The weekend stands apart, lit up.
 */
export function weekdayLayout({ cells, slot }: LayoutInput): LayoutResult {
  const labelH = 24;
  const groups = WEEK_ORDER.map((wd) =>
    cells.filter((c) => !c.pad && c.weekday === wd && c.count > 0).sort((a, b) => b.count - a.count),
  );
  const maxN = Math.max(1, ...groups.map((g) => g.length));
  const GAPC = 1.2;
  const WEEKEND_GAP = 1.6;

  let best = { pitch: 0, sub: 2 };
  for (let sub = 2; sub <= 9; sub++) {
    const units = 7 * sub + 6 * GAPC + WEEKEND_GAP;
    const rows = Math.ceil(maxN / sub);
    const pitch = Math.min(slot.w / units, (slot.h - labelH) / rows, 32);
    // Prefer towers that look like towers: taller than wide.
    const tall = rows >= sub * 1.6;
    if (pitch > best.pitch * (tall ? 1 : 1.25)) best = { pitch, sub };
  }
  const { pitch, sub } = best;
  const units = 7 * sub + 6 * GAPC + WEEKEND_GAP;
  const x0 = slot.x + (slot.w - units * pitch) / 2;
  const base = slot.y + slot.h - labelH;

  const pos = new Map<number, Target>();
  const labels: Label[] = [];
  groups.forEach((list, k) => {
    const weekend = k >= 5;
    const tx = x0 + (k * (sub + GAPC) + (weekend ? WEEKEND_GAP : 0)) * pitch;
    list.forEach((c, j) => {
      pos.set(
        c.i,
        place(
          tx + (j % sub) * pitch,
          base - (Math.floor(j / sub) + 1) * pitch,
          pitch,
          levelSize(c),
          weekend ? 1 : DIM + 0.1,
          0.05 + (k / 7) * 0.35 + (j / maxN) * 0.35,
        ),
      );
    });
    labels.push({
      key: `w${k}`,
      text: WEEK_LABELS[WEEK_ORDER[k]],
      x: tx,
      y: base + 6,
      w: sub * pitch,
      align: "center",
      strong: weekend,
    });
  });

  const targets = cells.map((c) => pos.get(c.i) ?? hidden());
  return { targets, labels };
}

/* ------------------------------------------------------------------- waffle */

/**
 * All 365 days as one block, filled from the bottom like a glass: the first `bright` squares
 * are full; the rest are small dots.
 */
export function waffleLayout({ cells, slot }: LayoutInput, bright: number): LayoutResult {
  const days = realDays(cells);
  const N = days.length;
  let best = { pitch: 0, C: 20 };
  for (let C = 8; C <= 80; C++) {
    const R = Math.ceil(N / C);
    const pitch = Math.min(slot.w / C, slot.h / R, 40);
    if (pitch > best.pitch) best = { pitch, C };
  }
  const { pitch, C } = best;
  const R = Math.ceil(N / C);
  const x0 = slot.x;
  const y0 = slot.y + slot.h - R * pitch;
  const idx = new Map(days.map((c, j) => [c.i, j]));

  const targets = cells.map((c) => {
    const j = idx.get(c.i);
    if (j === undefined) return hidden();
    const row = Math.floor(j / C);
    const lit = j < bright;
    // Unfilled cells are small dots of the same colour: an empty glass, not a grey one.
    return place(x0 + (j % C) * pitch, y0 + (R - 1 - row) * pitch, pitch, lit ? 1 : 0.26, 1, (j / N) * SPREAD);
  });
  return { targets, boxes: { waffle: { x: x0, y: y0, w: C * pitch, h: R * pitch } } };
}

/* ---------------------------------------------------------------- languages */

/** Split `total` into integer parts proportional to `shares` (largest remainder). */
export function apportion(shares: number[], total: number) {
  const sum = shares.reduce((a, b) => a + b, 0) || 1;
  const raw = shares.map((s) => (s / sum) * total);
  const out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i]++;
    left--;
  }
  return out;
}

/** Each language gets its own halftone size: first is solid, then progressively finer. */
export const LANGUAGE_SIZE = [1, 0.74, 0.55, 0.42, 0.3];

/** One block of squares per language, sized by share, each with a label above it. */
export function languageLayout(
  { cells, slot }: LayoutInput,
  languages: { name: string; share: number }[],
): LayoutResult {
  const days = realDays(cells);
  const counts = apportion(
    languages.map((l) => l.share),
    days.length,
  );
  const labelH = Math.max(26, Math.min(36, slot.h * 0.075));
  const blocks = languages.length;

  let pitch = 3;
  let C = Math.floor(slot.w / 3);
  for (let p = 36; p >= 3; p -= 0.25) {
    const c = Math.floor(slot.w / p);
    const rows = counts.reduce((a, n) => a + Math.ceil(n / c), 0);
    const h = rows * p + blocks * labelH + (blocks - 1) * p * 0.9;
    if (h <= slot.h) {
      pitch = p;
      C = c;
      break;
    }
  }
  const rowsTotal = counts.reduce((a, n) => a + Math.ceil(n / C), 0);
  const totalH = rowsTotal * pitch + blocks * labelH + (blocks - 1) * pitch * 0.9;
  let y = slot.y + Math.max(0, (slot.h - totalH) / 2);

  const pos = new Map<number, Target>();
  const labels: Label[] = [];
  let k = 0;
  languages.forEach((lang, b) => {
    labels.push({ key: lang.name, text: lang.name, x: slot.x, y, strong: b === 0 });
    y += labelH;
    const n = counts[b];
    const size = LANGUAGE_SIZE[Math.min(b, LANGUAGE_SIZE.length - 1)];
    for (let j = 0; j < n; j++, k++) {
      const c = days[k];
      pos.set(c.i, place(slot.x + (j % C) * pitch, y + Math.floor(j / C) * pitch, pitch, size, 1, (k / days.length) * SPREAD));
    }
    y += Math.ceil(n / C) * pitch + pitch * 0.9;
  });

  const targets = cells.map((c) => pos.get(c.i) ?? hidden());
  return { targets, labels };
}

/* -------------------------------------------------------------- personality */

/** Squares around the edge of the slot, in date order, clockwise from the top-left. */
function frameLayout({ cells, slot }: LayoutInput, scale: (c: Cell) => number, o = 1): LayoutResult {
  const days = realDays(cells);
  const N = days.length;
  const W = slot.w;
  const H = slot.h;
  // One ring if the squares come out big enough, otherwise two.
  let rings = 1;
  let pitch = (2 * (W + H)) / N;
  if (pitch < 14) {
    rings = 2;
    pitch = (2 * (W + H) - 8 * pitch) / (N / 2);
  }
  const perRing = Math.ceil(N / rings);

  const targets = cells.map(() => hidden());
  days.forEach((c, j) => {
    const ring = Math.floor(j / perRing);
    const k = j - ring * perRing;
    const off = ring * pitch;
    const w = W - 2 * off - pitch;
    const h = H - 2 * off - pitch;
    const per = 2 * (w + h);
    const t = (k / perRing) * per;
    let x: number;
    let y: number;
    if (t < w) [x, y] = [t, 0];
    else if (t < w + h) [x, y] = [w, t - w];
    else if (t < 2 * w + h) [x, y] = [w - (t - w - h), h];
    else [x, y] = [0, h - (t - 2 * w - h)];
    targets[c.i] = place(slot.x + off + x, slot.y + off + y, pitch, scale(c), o, (j / N) * 0.8);
  });
  return { targets };
}

/** A heap slumped into the bottom-right corner. December, panicking, on top. */
function heapLayout({ cells, slot }: LayoutInput): LayoutResult {
  const days = realDays(cells);
  const N = days.length;
  const SLOPE = 1.6;
  let pitch = 4;
  let base = 10;
  for (let p = 40; p >= 4; p -= 0.5) {
    const b = Math.floor(slot.w / p);
    let cap = 0;
    let rows = 0;
    for (let w = b; w > 0; w -= SLOPE) {
      cap += Math.floor(w);
      rows++;
      if (cap >= N) break;
    }
    if (cap >= N && rows * p <= slot.h) {
      pitch = p;
      base = b;
      break;
    }
  }
  const targets = cells.map(() => hidden());
  let j = 0;
  let row = 0;
  for (let w = base; j < N && w > 0; w -= SLOPE, row++) {
    const cols = Math.floor(w);
    for (let col = 0; col < cols && j < N; col++, j++) {
      const c = days[j];
      const dec = c.month === 11;
      targets[c.i] = place(
        slot.x + slot.w - (col + 1) * pitch,
        slot.y + slot.h - (row + 1) * pitch,
        pitch,
        dec ? 1 : levelSize(c),
        dec ? 1 : DIM + 0.15,
        (j / N) * 0.9,
      );
    }
  }
  return { targets };
}

/** One tall, thin tower. All your work happened in a few big spikes. */
function spikeLayout({ cells, slot }: LayoutInput): LayoutResult {
  const days = [...realDays(cells)].sort((a, b) => a.count - b.count);
  const N = days.length;
  let best = { pitch: 0, cols: 3 };
  for (let cols = 2; cols <= 12; cols++) {
    const rows = Math.ceil(N / cols);
    const pitch = Math.min(slot.h / rows, (slot.w * 0.5) / cols, 24);
    if (pitch > best.pitch && rows >= cols * 2.5) best = { pitch, cols };
  }
  const { pitch, cols } = best;
  const x0 = slot.x + slot.w - cols * pitch;
  const targets = cells.map(() => hidden());
  days.forEach((c, j) => {
    targets[c.i] = place(
      x0 + (j % cols) * pitch,
      slot.y + slot.h - (Math.floor(j / cols) + 1) * pitch,
      pitch,
      levelSize(c),
      1,
      (j / N) * 0.8,
    );
  });
  return { targets };
}

/** A perfectly tidy block. */
function neatLayout(input: LayoutInput): LayoutResult {
  const res = waffleLayout(input, Infinity);
  res.targets = res.targets.map((t, i) => {
    if (t.hidden) return t;
    const scale = levelSize(input.cells[i]);
    const inset = (t.s - t.s * scale) / 2;
    return { ...t, x: r(t.x + inset), y: r(t.y + inset), s: t.s * scale };
  });
  return res;
}

/** Six little piles, one per side project. */
function clustersLayout({ cells, slot, viewport }: LayoutInput): LayoutResult {
  const days = realDays(cells);
  const groups = 6;
  const per = Math.ceil(days.length / groups);
  const gc = slot.w > slot.h ? 3 : 2;
  const gr = groups / gc;
  const cellW = slot.w / gc;
  const cellH = slot.h / gr;
  const side = Math.ceil(Math.sqrt(per));
  const pitch = Math.min((cellW * 0.7) / side, (cellH * 0.7) / side, 18);
  const targets = cells.map(() => hidden());
  days.forEach((c, j) => {
    const g = Math.floor(j / per);
    const k = j - g * per;
    const gx = slot.x + (g % gc) * cellW + (cellW - side * pitch) / 2 + ((g * 37) % 11) - 5;
    const gy = slot.y + Math.floor(g / gc) * cellH + (cellH - side * pitch) / 2 + ((g * 53) % 13) - 6;
    targets[c.i] = place(
      Math.min(viewport.w - pitch, gx + (k % side) * pitch),
      gy + Math.floor(k / side) * pitch,
      pitch,
      levelSize(c),
      1,
      (g / groups) * 0.5 + (k / per) * 0.3,
    );
  });
  return { targets };
}

/** Personalities whose shape is a frame around the text (the rest sit beneath it). */
export const FRAMED: PersonalityId[] = ["blank", "streak", "weekend", "regular"];

export function personalityLayout(input: LayoutInput, id: PersonalityId): LayoutResult {
  switch (id) {
    case "blank":
      return frameLayout(input, () => 0.3, 0.6);
    case "december":
      return heapLayout(input);
    case "sprinter":
      return spikeLayout(input);
    case "steady":
      return neatLayout(input);
    case "sidequest":
      return clustersLayout(input);
    default:
      return frameLayout(input, levelSize);
  }
}

/* ------------------------------------------------------------------ helpers */

/** Everything hidden: used while a slot hasn't been measured yet. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/**
 * The drumroll before the personality: every day crowds into one sunflower, busiest at the
 * heart, and breathes in rings from the middle out while we "think".
 */
export function huddleLayout({ cells, slot }: LayoutInput): LayoutResult {
  const days = realDays(cells).sort((a, b) => b.count - a.count || a.day - b.day);
  const n = days.length;
  // A sunflower of n seeds with spacing c fills a disc of radius c·√n.
  const c = Math.min(11, (Math.min(slot.w, slot.h) * 0.44) / Math.sqrt(Math.max(1, n)));
  const pitch = c * Math.sqrt(Math.PI); // the area each seed gets, as a square
  const half = fullSize(pitch) / 2;
  const cx = slot.x + slot.w / 2;
  const cy = slot.y + slot.h / 2;
  const targets = cells.map(() => hidden());
  const pulse: (number | null)[] = cells.map(() => null);
  days.forEach((d, k) => {
    const rad = c * Math.sqrt(k + 0.5);
    const a = k * GOLDEN_ANGLE;
    const ring = Math.sqrt(k / n);
    targets[d.i] = place(
      cx + rad * Math.cos(a) - half,
      cy + rad * Math.sin(a) - half,
      pitch,
      Math.max(0.42, levelSize(d)),
      d.future ? DIM : 1,
      ring * 0.3,
    );
    pulse[d.i] = 0.25 + ring * 0.85;
  });
  return { targets, pulse };
}

export function emptyLayout(cells: Cell[]): LayoutResult {
  return { targets: cells.map(hidden) };
}
