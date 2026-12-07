import { parseStoredJournal, type JournalEntry } from "@studio/core";

export const JOURNAL_STORAGE_KEY = "one-good-thing.entries.v1";

function browserStorage(): Storage | null {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    return storage;
  } catch {
    return null;
  }
}

export function loadJournal(): JournalEntry[] {
  const storage = browserStorage();
  if (!storage) return [];
  return parseStoredJournal(storage.getItem(JOURNAL_STORAGE_KEY));
}

export function persistJournal(entries: readonly JournalEntry[]): boolean {
  const storage = browserStorage();
  if (!storage) return false;
  try {
    storage.setItem(JOURNAL_STORAGE_KEY, JSON.stringify(entries));
    return true;
  } catch {
    return false;
  }
}
