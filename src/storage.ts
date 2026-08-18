import type { Appointment, CalendarNote, Screen } from "./types";

const APPT_KEY = "day-link-appt";
const NOTES_KEY = "day-link-notes";

// ─── Appointment state ───────────────────────────────────────────────────────

export type SavedState = {
  screen: Screen;
  appointment: Appointment;
  responderId: string;
};

export function loadState(): SavedState | null {
  try {
    const raw = localStorage.getItem(APPT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedState;
    if (!parsed?.appointment?.dates?.length) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveState(state: SavedState): void {
  localStorage.setItem(APPT_KEY, JSON.stringify(state));
}

export function clearState(): void {
  localStorage.removeItem(APPT_KEY);
}

// ─── Calendar notes ──────────────────────────────────────────────────────────

export function loadNotes(): CalendarNote[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CalendarNote[];
  } catch {
    return [];
  }
}

export function saveNotes(notes: CalendarNote[]): void {
  localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
}
