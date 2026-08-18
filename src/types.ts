export type Screen = "create" | "respond" | "result";

export type CalendarNote = {
  id: string;
  date: string;   // "YYYY-MM-DD"
  startTime?: string; // "HH:MM" (optional)
  endTime?: string; // "HH:MM" (optional)
  text: string;
  authorName?: string;
  authorId?: string;
  createdAt: number;
};

export type Tab = "calendar" | "schedule";

export type Availability = "available" | "unavailable" | "undecided";

export type Participant = {
  id: string;
  name: string;
};

export type Responses = Record<string, Record<string, Availability>>;

export type Appointment = {
  id: string;
  title: string;
  dates: string[];
  times: string[];
  participants: Participant[];
  responses: Responses;
};

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  available: "가능",
  unavailable: "불가",
  undecided: "미정",
};
