import type { Appointment, Availability, Participant } from "../types";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function formatISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function getThisWeekDates(now = new Date()): string[] {
  const day = now.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);

  return Array.from({ length: 7 }, (_, index) => {
    const next = new Date(monday);
    next.setDate(monday.getDate() + index);
    return formatISODate(next);
  });
}

export function buildTimes(startHour: number, endHour: number): string[] {
  const times: string[] = [];
  for (let hour = startHour; hour < endHour; hour += 1) {
    times.push(`${String(hour).padStart(2, "0")}:00`);
  }
  return times;
}

export function slotKey(date: string, time: string): string {
  return `${date}|${time}`;
}

export function weekdayLabel(date: string): string {
  return WEEKDAYS[parseISODate(date).getDay()];
}

export function dateHeading(date: string): { weekday: string; monthDay: string } {
  const parsed = parseISODate(date);
  return {
    weekday: WEEKDAYS[parsed.getDay()],
    monthDay: `${parsed.getMonth() + 1}/${parsed.getDate()}`,
  };
}

export function timeRangeLabel(time: string): string {
  const [hour] = time.split(":").map(Number);
  const next = `${String(hour + 1).padStart(2, "0")}:00`;
  return `${time}–${next}`;
}

export function createId(): string {
  return crypto.randomUUID();
}

export function getSlotStatus(
  appointment: Appointment,
  participantId: string,
  key: string,
): Availability | null {
  return appointment.responses[participantId]?.[key] ?? null;
}

export function unansweredCount(appointment: Appointment, participantId: string): number {
  const total = appointment.dates.length * appointment.times.length;
  const answered = Object.keys(appointment.responses[participantId] ?? {}).length;
  return total - answered;
}

export function getUnconfirmed(appointment: Appointment): Participant[] {
  return appointment.participants.filter(
    (participant) => unansweredCount(appointment, participant.id) > 0,
  );
}

export function isEveryoneAvailable(appointment: Appointment, key: string): boolean {
  if (appointment.participants.length === 0) return false;
  return appointment.participants.every(
    (participant) => appointment.responses[participant.id]?.[key] === "available",
  );
}

export type OverlapSlot = {
  date: string;
  time: string;
  key: string;
};

export function getOverlapSlots(appointment: Appointment): OverlapSlot[] {
  const slots: OverlapSlot[] = [];
  for (const date of appointment.dates) {
    for (const time of appointment.times) {
      const key = slotKey(date, time);
      if (isEveryoneAvailable(appointment, key)) {
        slots.push({ date, time, key });
      }
    }
  }
  return slots;
}

export function namesByStatus(
  appointment: Appointment,
  key: string,
): Record<Availability | "pending", string[]> {
  const grouped: Record<Availability | "pending", string[]> = {
    available: [],
    unavailable: [],
    undecided: [],
    pending: [],
  };

  for (const participant of appointment.participants) {
    const status = getSlotStatus(appointment, participant.id, key);
    if (status === null) grouped.pending.push(participant.name);
    else grouped[status].push(participant.name);
  }

  return grouped;
}
