/** Formatting helpers shared by server and client. All dates are plain YYYY-MM-DD, read as UTC. */

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAYS_SHORT = WEEKDAYS.map((d) => d.slice(0, 3));

const nf = new Intl.NumberFormat("en-US");
export const num = (n: number) => nf.format(n);

export const pct = (share: number) => Math.round(share * 100);

export function parseDate(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function isoDate(d: Date) {
  return d.toISOString().slice(0, 10);
}

/** "March 12" */
export function shortDate(date: string) {
  const d = parseDate(date);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

/** "Tuesday, March 12" */
export function longDate(date: string) {
  const d = parseDate(date);
  return `${WEEKDAYS[d.getUTCDay()]}, ${shortDate(date)}`;
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${num(n)} ${n === 1 ? one : many}`;
}
