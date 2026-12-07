"use client";

import {
  MAX_ENTRY_LENGTH,
  buildMonthGrid,
  findEntry,
  formatFullDate,
  formatMonthDay,
  formatMonthTitle,
  isFutureDate,
  monthOf,
  saveDay,
  shiftMonth,
  toDateKey,
  weekdayName,
  type JournalEntry,
  type MonthCursor,
} from "@studio/core";
import { useEffect, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import { loadJournal, persistJournal } from "../lib/journal-store";

const WEEKDAY_HEADINGS = [
  { long: "Sunday", short: "S" },
  { long: "Monday", short: "M" },
  { long: "Tuesday", short: "T" },
  { long: "Wednesday", short: "W" },
  { long: "Thursday", short: "T" },
  { long: "Friday", short: "F" },
  { long: "Saturday", short: "S" },
] as const;

function classes(...names: Array<string | false>): string {
  return names.filter(Boolean).join(" ");
}

function dayLabel(date: string, hasEntry: boolean, isToday: boolean): string {
  const full = formatFullDate(date) ?? date;
  const parts = [full];
  if (isToday) parts.push("today");
  parts.push(hasEntry ? "kept" : "empty");
  return parts.join(", ");
}

export function Journal() {
  const [today, setToday] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState<MonthCursor | null>(null);
  const [entries, setEntries] = useState<readonly JournalEntry[]>([]);
  const [drafts, setDrafts] = useState<Readonly<Record<string, string>>>({});
  const [status, setStatus] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const key = toDateKey(new Date());
    setToday(key);
    setSelected(key);
    setCursor(monthOf(key));
    setEntries(loadJournal());
  }, []);

  const savedBody = selected ? (findEntry(entries, selected)?.body ?? "") : "";
  const draft = selected ? (drafts[selected] ?? savedBody) : "";
  const trimmed = draft.trim();
  const dirty = trimmed !== savedBody;
  const future = Boolean(today && selected && isFutureDate(selected, today));
  const clearing = dirty && trimmed.length === 0 && savedBody.length > 0;

  function openDay(date: string) {
    const month = monthOf(date);
    if (!month) return;
    setSelected(date);
    setCursor(month);
    setStatus("");
    setSaveError("");
  }

  function onDraft(value: string) {
    if (!selected) return;
    setDrafts((current) => ({ ...current, [selected]: value }));
    setStatus("");
    setSaveError("");
  }

  function onSave() {
    if (!selected || future) return;
    if (trimmed === savedBody) return;

    const result = saveDay(entries, selected, draft, new Date().toISOString());
    if (!result.ok) {
      setSaveError(
        result.reason === "too-long" ? "That one is a little too long to keep." : "That day could not be kept.",
      );
      setStatus("");
      return;
    }

    if (!persistJournal(result.entries)) {
      setSaveError("Couldn't keep this on this device.");
      setStatus("");
      return;
    }

    setEntries(result.entries);
    setDrafts((current) => {
      if (!(selected in current)) return current;
      const next = { ...current };
      delete next[selected];
      return next;
    });
    setSaveError("");
    setStatus(trimmed.length > 0 ? "Kept." : "Cleared.");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onSave();
    }
  }

  if (!today || !selected || !cursor) {
    return (
      <main className="journal" aria-busy="true">
        <p className="journal-mark">One good thing</p>
        <p className="sr-only">Opening today.</p>
      </main>
    );
  }

  const weekday = weekdayName(selected) ?? "Today";
  const dateline = formatMonthDay(selected) ?? selected;
  const monthTitle = formatMonthTitle(cursor.year, cursor.monthIndex) ?? "Calendar";
  const grid = buildMonthGrid(cursor.year, cursor.monthIndex);
  const keptDates = new Set(entries.map((entry) => entry.date));
  const weeks = Array.from({ length: grid.length / 7 }, (_, index) => grid.slice(index * 7, index * 7 + 7));

  let prompt = "One good thing.";
  if (future) prompt = "This day hasn't arrived.";
  else if (selected === today) prompt = "What was one good thing?";
  else if (!savedBody && trimmed.length === 0) prompt = "Nothing kept from this day.";

  return (
    <main className="journal">
      <header className="journal-header">
        <p className="journal-mark">One good thing</p>
        {selected !== today ? (
          <button type="button" className="journal-today" onClick={() => openDay(today)}>
            Return to today
          </button>
        ) : null}
      </header>

      <article aria-labelledby="journal-date">
        <h1 id="journal-date" className="journal-date">
          {weekday}
        </h1>
        <p className="journal-dateline">{dateline}</p>

        {future ? (
          <p className="journal-prompt journal-entry">{prompt}</p>
        ) : (
          <form className="journal-entry" onSubmit={onSubmit}>
            <label className="journal-prompt" htmlFor="good-thing">
              {prompt}
            </label>
            <textarea
              id="good-thing"
              className="entry"
              value={draft}
              rows={4}
              maxLength={MAX_ENTRY_LENGTH}
              placeholder="A small thing is enough."
              autoCapitalize="sentences"
              spellCheck
              onChange={(event) => onDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <div className="journal-actions">
              {clearing ? (
                <button type="submit" className="clear-day">
                  Clear this day
                </button>
              ) : dirty ? (
                <button type="submit" className="keep">
                  Keep
                </button>
              ) : null}
              <p className={classes("journal-status", Boolean(saveError) && "is-error")} aria-live="polite">
                {saveError || (!dirty && savedBody ? "Kept." : status)}
              </p>
            </div>
          </form>
        )}
      </article>

      <section className="calendar" aria-label="Past days">
        <div className="calendar-bar">
          <button
            type="button"
            className="month-nav"
            onClick={() => setCursor(shiftMonth(cursor.year, cursor.monthIndex, -1))}
          >
            Previous
          </button>
          <h2 className="calendar-title">{monthTitle}</h2>
          <button type="button" className="month-nav" onClick={() => setCursor(shiftMonth(cursor.year, cursor.monthIndex, 1))}>
            Next
          </button>
        </div>
        <div className="weekdays" aria-hidden="true">
          {WEEKDAY_HEADINGS.map((heading) => (
            <span key={heading.long}>{heading.short}</span>
          ))}
        </div>
        <div>
          {weeks.map((week) => (
            <div className="calendar-week" key={week[0]?.date ?? "week"}>
              {week.map((day) => {
                const hasEntry = keptDates.has(day.date);
                const isToday = day.date === today;
                const isSelected = day.date === selected;
                return (
                  <button
                    key={day.date}
                    type="button"
                    className={classes(
                      "day",
                      !day.inMonth && "is-outside",
                      isFutureDate(day.date, today) && "is-ahead",
                      isToday && "is-today",
                      hasEntry && "has-entry",
                    )}
                    aria-label={dayLabel(day.date, hasEntry, isToday)}
                    aria-pressed={isSelected}
                    {...(isToday ? { "aria-current": "date" as const } : {})}
                    onClick={() => openDay(day.date)}
                  >
                    {Number(day.date.slice(8))}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
