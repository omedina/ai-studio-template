import { describe, expect, it } from "vitest";
import {
  buildMonthGrid,
  findEntry,
  formatFullDate,
  formatMonthTitle,
  isFutureDate,
  isValidDateKey,
  parseStoredJournal,
  readJournalEntries,
  saveDay,
  shiftMonth,
  toDateKey,
  weekdayName,
} from "./journal";

const KEPT_AT = "2026-12-06T20:00:00.000Z";

describe("journal dates", () => {
  it("formats a local calendar date without shifting the day", () => {
    expect(toDateKey(new Date(2026, 11, 6))).toBe("2026-12-06");
    expect(weekdayName("2026-12-06")).toBe("Sunday");
    expect(formatFullDate("2026-12-06")).toBe("Sunday, December 6, 2026");
  });

  it("rejects dates that are not real calendar days", () => {
    expect(isValidDateKey("2026-02-31")).toBe(false);
    expect(isValidDateKey("2026-13-01")).toBe(false);
    expect(isValidDateKey("12/06/2026")).toBe(false);
    expect(isValidDateKey("2026-12-06")).toBe(true);
  });

  it("treats only a later calendar day as the future", () => {
    expect(isFutureDate("2026-12-07", "2026-12-06")).toBe(true);
    expect(isFutureDate("2026-12-06", "2026-12-06")).toBe(false);
    expect(isFutureDate("2026-12-05", "2026-12-06")).toBe(false);
  });

  it("builds a Sunday-first month, including the edges of December 2026", () => {
    const days = buildMonthGrid(2026, 11);
    expect(days).toHaveLength(35);
    expect(days[0]).toEqual({ date: "2026-11-29", inMonth: false });
    expect(days[2]).toEqual({ date: "2026-12-01", inMonth: true });
    expect(days[32]).toEqual({ date: "2026-12-31", inMonth: true });
    expect(days[34]).toEqual({ date: "2027-01-02", inMonth: false });
    expect(formatMonthTitle(2026, 11)).toBe("December 2026");
  });

  it("keeps a Sunday-aligned February on four exact weeks", () => {
    const days = buildMonthGrid(2026, 1);
    expect(days).toHaveLength(28);
    expect(days.every((day) => day.inMonth)).toBe(true);
    expect(days[0]?.date).toBe("2026-02-01");
    expect(days[27]?.date).toBe("2026-02-28");
  });

  it("steps across year boundaries", () => {
    expect(shiftMonth(2026, 11, 1)).toEqual({ year: 2027, monthIndex: 0 });
    expect(shiftMonth(2026, 0, -1)).toEqual({ year: 2025, monthIndex: 11 });
  });
});

describe("saveDay", () => {
  it("keeps one entry per day and replaces it on a later save", () => {
    const first = saveDay([], "2026-12-06", "  The light on the table.  ", KEPT_AT);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.entries).toEqual([
      { date: "2026-12-06", body: "The light on the table.", updatedAt: KEPT_AT },
    ]);

    const second = saveDay(first.entries, "2026-12-06", "A quiet walk.", "2026-12-06T22:00:00.000Z");
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.entries).toHaveLength(1);
    expect(findEntry(second.entries, "2026-12-06")?.body).toBe("A quiet walk.");
    expect(first.entries[0]?.body).toBe("The light on the table.");
  });

  it("leaves other days in place", () => {
    const existing = [{ date: "2026-12-05", body: "Soup.", updatedAt: KEPT_AT }];
    const result = saveDay(existing, "2026-12-06", "A letter.", KEPT_AT);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entries.map((entry) => entry.date)).toEqual(["2026-12-05", "2026-12-06"]);
  });

  it("clears a day when the note is blank", () => {
    const existing = [{ date: "2026-12-06", body: "Soup.", updatedAt: KEPT_AT }];
    const result = saveDay(existing, "2026-12-06", "   \n", KEPT_AT);
    expect(result).toEqual({ ok: true, entries: [] });
  });

  it("refuses an impossible day or a note past the limit", () => {
    expect(saveDay([], "2026-02-31", "Hello.", KEPT_AT)).toEqual({ ok: false, reason: "invalid-date" });
    const result = saveDay([], "2026-12-06", "a".repeat(2001), KEPT_AT);
    expect(result).toEqual({ ok: false, reason: "too-long" });
  });
});

describe("readJournalEntries", () => {
  it("drops malformed rows and keeps the newest note for a day", () => {
    const entries = readJournalEntries([
      { date: "2026-12-06", body: "Older", updatedAt: "2026-12-06T10:00:00.000Z" },
      { date: "2026-12-06", body: "Newer", updatedAt: "2026-12-06T18:00:00.000Z" },
      { date: "2026-12-07", body: "   ", updatedAt: "2026-12-07T18:00:00.000Z" },
      { date: "2026-02-31", body: "Nope", updatedAt: "2026-12-07T18:00:00.000Z" },
      { date: "2026-12-04", body: "Kept", updatedAt: "not-a-time" },
      null,
      "nope",
    ]);

    expect(entries).toEqual([
      { date: "2026-12-04", body: "Kept", updatedAt: "" },
      { date: "2026-12-06", body: "Newer", updatedAt: "2026-12-06T18:00:00.000Z" },
    ]);
  });

  it("does not let an older duplicate overwrite a newer one", () => {
    const entries = readJournalEntries([
      { date: "2026-12-06", body: "Newer", updatedAt: "2026-12-07T12:00:00.000Z" },
      { date: "2026-12-06", body: "Older", updatedAt: "2026-12-06T12:00:00.000Z" },
    ]);
    expect(entries).toEqual([
      { date: "2026-12-06", body: "Newer", updatedAt: "2026-12-07T12:00:00.000Z" },
    ]);
  });

  it("returns nothing for a broken store payload", () => {
    expect(readJournalEntries({ date: "2026-12-06" })).toEqual([]);
    expect(parseStoredJournal(null)).toEqual([]);
    expect(parseStoredJournal("{")).toEqual([]);
    expect(parseStoredJournal('[{"date":"2026-12-06","body":"Tea.","updatedAt":"2026-12-06T20:00:00.000Z"}]')).toEqual([
      { date: "2026-12-06", body: "Tea.", updatedAt: "2026-12-06T20:00:00.000Z" },
    ]);
  });
});
