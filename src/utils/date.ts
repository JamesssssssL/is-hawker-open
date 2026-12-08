/**
 * The dataset stores dates like "7/12/2026" (D/M/YYYY).
 * Empty values, "nil" and "NA" mean "no closure".
 *
 * Returns a UTC timestamp, or null if the value is not a usable date.
 */
export function parseDatasetDate(value: string | undefined): number | null {
  if (!value) return null;

  const text = value.trim();
  if (/^(nil|na)$/i.test(text)) return null;

  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (!match) return null;

  const [, day, month, year] = match;
  const timestamp = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const parsed = new Date(timestamp);

  // Reject impossible dates such as 31/2/2026.
  const isValid =
    parsed.getUTCFullYear() === Number(year) &&
    parsed.getUTCMonth() === Number(month) - 1 &&
    parsed.getUTCDate() === Number(day);

  return isValid ? timestamp : null;
}

/** Convert a timestamp to "YYYY-MM-DD". */
export function toIsoDate(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}

/**
 * Check whether `date` falls inside an inclusive ISO date range.
 * "Today" is evaluated in Singapore time (Asia/Singapore).
 */
export function isWithinPeriod(
  date: Date,
  startIso: string,
  endIso: string,
): boolean {
  const today = Date.parse(`${singaporeTodayIso(date)}T00:00:00Z`);
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  return today >= start && today <= end;
}

/** The calendar date in Singapore as "YYYY-MM-DD". */
export function singaporeTodayIso(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-SG", {
    timeZone: "Asia/Singapore",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";

  return `${value("year")}-${value("month")}-${value("day")}`;
}


