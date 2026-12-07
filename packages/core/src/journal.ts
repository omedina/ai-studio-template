export const MAX_ENTRY_LENGTH = 2000;

const DATE_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export interface JournalEntry {
  date: string;
  body: string;
  updatedAt: string;
}

export interface CalendarDay {
  date: string;
  inMonth: boolean;
}

export interface MonthCursor {
  year: number;
  monthIndex: number;
}

export type SaveDayResult =
  | { ok: true; entries: JournalEntry[] }
  | { ok: false; reason: "invalid-date" | "too-long" };

interface DateParts {
  year: number;
  month: number;
  day: number;
}

function dateParts(dateKey: string): DateParts | null {
  const match = DATE_KEY.exec(dateKey);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return { year, month, day };
}

export function isValidDateKey(dateKey: string): boolean {
  return dateParts(dateKey) !== null;
}

/** Calendar date in the runtime's local timezone, as YYYY-MM-DD. */
export function toDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isFutureDate(date: string, today: string): boolean {
  if (!isValidDateKey(date) || !isValidDateKey(today)) return false;
  return date > today;
}

export function weekdayName(dateKey: string): string | null {
  const parts = dateParts(dateKey);
  if (!parts) return null;
  return WEEKDAYS[new Date(parts.year, parts.month - 1, parts.day).getDay()] ?? null;
}

export function formatMonthDay(dateKey: string): string | null {
  const parts = dateParts(dateKey);
  if (!parts) return null;
  const month = MONTHS[parts.month - 1];
  if (!month) return null;
  return `${month} ${parts.day}, ${parts.year}`;
}

export function formatFullDate(dateKey: string): string | null {
  const weekday = weekdayName(dateKey);
  const monthDay = formatMonthDay(dateKey);
  if (!weekday || !monthDay) return null;
  return `${weekday}, ${monthDay}`;
}

export function formatMonthTitle(year: number, monthIndex: number): string | null {
  const month = MONTHS[monthIndex];
  if (!month) return null;
  return `${month} ${year}`;
}

export function monthOf(dateKey: string): MonthCursor | null {
  const parts = dateParts(dateKey);
  if (!parts) return null;
  return { year: parts.year, monthIndex: parts.month - 1 };
}

export function shiftMonth(year: number, monthIndex: number, delta: number): MonthCursor {
  const next = new Date(year, monthIndex + delta, 1);
  return { year: next.getFullYear(), monthIndex: next.getMonth() };
}

export function buildMonthGrid(year: number, monthIndex: number): CalendarDay[] {
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const days: CalendarDay[] = [];

  for (let index = 0; index < firstWeekday; index += 1) {
    const date = new Date(year, monthIndex, 1 - (firstWeekday - index));
    days.push({ date: toDateKey(date), inMonth: false });
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    days.push({ date: toDateKey(new Date(year, monthIndex, day)), inMonth: true });
  }

  let trailing = 1;
  while (days.length % 7 !== 0) {
    days.push({ date: toDateKey(new Date(year, monthIndex + 1, trailing)), inMonth: false });
    trailing += 1;
  }

  return days;
}

export function findEntry(entries: readonly JournalEntry[], date: string): JournalEntry | undefined {
  return entries.find((entry) => entry.date === date);
}

function compareByDate(a: JournalEntry, b: JournalEntry): number {
  if (a.date < b.date) return -1;
  if (a.date > b.date) return 1;
  return 0;
}

/**
 * One note per day. A blank or whitespace-only body clears that day.
 * The input list is left unchanged.
 */
export function saveDay(
  entries: readonly JournalEntry[],
  date: string,
  body: string,
  updatedAt: string,
): SaveDayResult {
  if (!isValidDateKey(date)) return { ok: false, reason: "invalid-date" };
  const text = body.trim();
  if (text.length > MAX_ENTRY_LENGTH) return { ok: false, reason: "too-long" };

  const remaining = entries.filter((entry) => entry.date !== date);
  const next = text.length > 0 ? [...remaining, { date, body: text, updatedAt }] : [...remaining];
  next.sort(compareByDate);
  return { ok: true, entries: next };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function readJournalEntries(raw: unknown): JournalEntry[] {
  if (!Array.isArray(raw)) return [];

  const byDate = new Map<string, JournalEntry>();
  for (const item of raw) {
    if (!isRecord(item)) continue;
    if (typeof item.date !== "string" || !isValidDateKey(item.date)) continue;
    if (typeof item.body !== "string") continue;
    const body = item.body.trim();
    if (!body || body.length > MAX_ENTRY_LENGTH) continue;
    const updatedAt =
      typeof item.updatedAt === "string" && !Number.isNaN(Date.parse(item.updatedAt)) ? item.updatedAt : "";
    const entry: JournalEntry = { date: item.date, body, updatedAt };
    const existing = byDate.get(entry.date);
    if (!existing || entry.updatedAt >= existing.updatedAt) byDate.set(entry.date, entry);
  }

  return [...byDate.values()].sort(compareByDate);
}

export function parseStoredJournal(raw: string | null): JournalEntry[] {
  if (!raw) return [];
  try {
    return readJournalEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}
