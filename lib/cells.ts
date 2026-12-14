/**
 * The 371 squares: 53 weeks × 7 days, Sunday-first like GitHub's calendar.
 * 2026 starts on a Thursday, so the first four and last two cells are padding
 * that never shows. Every other cell is one real day of the year.
 */
export type Cell = {
  i: number;
  /** Day of year (0-based), or -1 for padding. */
  day: number;
  pad: boolean;
  date: string;
  week: number;
  weekday: number;
  month: number;
  count: number;
  level: number;
  future: boolean;
};

export function leadDays(year: number) {
  return new Date(Date.UTC(year, 0, 1)).getUTCDay();
}

export function daysInYear(year: number) {
  return (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;
}

export function cellCount(year: number) {
  return Math.ceil((leadDays(year) + daysInYear(year)) / 7) * 7;
}

/**
 * Build the cells. With no data (still loading) every day is empty and nothing is "future"
 * yet, so the skeleton calendar is the full year.
 */
export function buildCells(
  year: number,
  data?: { counts: number[]; levels: number[]; elapsedDays: number },
): Cell[] {
  const lead = leadDays(year);
  const n = daysInYear(year);
  const total = cellCount(year);
  const cells: Cell[] = [];
  for (let i = 0; i < total; i++) {
    const day = i - lead;
    const pad = day < 0 || day >= n;
    const d = new Date(Date.UTC(year, 0, 1 + day));
    cells.push({
      i,
      day: pad ? -1 : day,
      pad,
      date: pad ? "" : d.toISOString().slice(0, 10),
      week: Math.floor(i / 7),
      weekday: i % 7,
      month: pad ? -1 : d.getUTCMonth(),
      count: pad ? 0 : (data?.counts[day] ?? 0),
      level: pad ? 0 : (data?.levels[day] ?? 0),
      future: pad ? false : data ? day >= data.elapsedDays : false,
    });
  }
  return cells;
}

export const dayIndex = (year: number, date: string) =>
  (Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) - Date.UTC(year, 0, 1)) / 86_400_000;
