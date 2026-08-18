import type { CalendarNote } from "../types";

export const SLOT_START_HOUR = 0;
export const SLOT_END_HOUR = 24;

export function timeToMinutes(value: string): number {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + (minute || 0);
}

export function hourlySlots(): string[] {
  const slots: string[] = [];
  for (let hour = SLOT_START_HOUR; hour < SLOT_END_HOUR; hour += 1) {
    slots.push(`${String(hour).padStart(2, "0")}:00`);
  }
  return slots;
}

function busyRanges(notes: CalendarNote[]): Array<{ start: number; end: number } | "all"> {
  return notes.map((note) => {
    if (!note.startTime && !note.endTime) return "all";
    const start = timeToMinutes(note.startTime ?? note.endTime ?? "00:00");
    const rawEnd = note.endTime ? timeToMinutes(note.endTime) : start + 60;
    if (!Number.isFinite(start) || !Number.isFinite(rawEnd)) return "all";
    return { start, end: rawEnd <= start ? start + 60 : rawEnd };
  });
}

function freeSlotsForPerson(notesOnDate: CalendarNote[]): Set<string> {
  const ranges = busyRanges(notesOnDate);
  if (ranges.includes("all")) return new Set<string>();
  const busy = ranges.filter((range): range is { start: number; end: number } => range !== "all");
  const free = new Set<string>();
  for (const slot of hourlySlots()) {
    const start = timeToMinutes(slot);
    const end = start + 60;
    const blocked = busy.some((range) => start < range.end && end > range.start);
    if (!blocked) free.add(slot);
  }
  return free;
}

export function commonFreeSlots(
  memberIds: string[],
  notesByAuthor: Record<string, CalendarNote[]>,
  date: string,
): string[] {
  if (memberIds.length === 0) return [];
  let common: Set<string> | null = null;
  for (const memberId of memberIds) {
    const dayNotes = (notesByAuthor[memberId] ?? []).filter(
      (note) => note.date.slice(0, 10) === date,
    );
    const free = freeSlotsForPerson(dayNotes);
    if (common === null) {
      common = free;
    } else {
      const next = new Set<string>();
      for (const slot of common) {
        if (free.has(slot)) next.add(slot);
      }
      common = next;
    }
  }
  return hourlySlots().filter((slot) => common?.has(slot));
}

export function datesWithCommonFreeSlots(
  dates: string[],
  memberIds: string[],
  notesByAuthor: Record<string, CalendarNote[]>,
): Set<string> {
  return new Set(dates.filter((date) => commonFreeSlots(memberIds, notesByAuthor, date).length > 0));
}
