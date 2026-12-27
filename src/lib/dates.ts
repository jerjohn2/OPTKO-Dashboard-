/**
 * Date-only values are calendar days in the user's local timezone.
 * `new Date("YYYY-MM-DD")` is UTC midnight and can fall on the previous local day.
 * These helpers never use that form.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function parseLocalDate(value: string): Date | null {
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const yearText = match[1];
  const monthText = match[2];
  const dayText = match[3];
  if (yearText === undefined || monthText === undefined || dayText === undefined) return null;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day, 0, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function isIsoDate(value: string): boolean {
  return parseLocalDate(value) !== null;
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayLocal(now: Date = new Date()): string {
  return formatLocalDate(now);
}

export function addDays(isoDate: string, days: number): string {
  const date = parseLocalDate(isoDate);
  if (!date) throw new Error(`Invalid date: ${isoDate}`);
  const shifted = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  return formatLocalDate(shifted);
}

/** Whole calendar days from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number | null {
  const start = parseLocalDate(from);
  const end = parseLocalDate(to);
  if (!start || !end) return null;
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endUtc - startUtc) / MS_PER_DAY);
}
