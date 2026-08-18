import type { CalendarNote } from "../types";
import { displayName } from "./auth";
import { isSupabaseConfigured, supabase } from "./supabase";
import type { Database } from "./database.types";

const ROOM_CODE_KEY = "day-link-room-code";

export type Room = Database["public"]["Tables"]["rooms"]["Row"];
type NoteRow = Database["public"]["Tables"]["calendar_notes"]["Row"];

function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function toHm(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  return value.slice(0, 5);
}

function fromRow(row: NoteRow): CalendarNote {
  return {
    id: row.id,
    date: row.date,
    startTime: toHm(row.start_time),
    endTime: toHm(row.end_time),
    text: row.text,
    authorName: row.author_name ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
  };
}

export function readRoomCodeFromUrl(): string | null {
  const code = new URLSearchParams(window.location.search).get("room");
  return code?.trim().toUpperCase() || null;
}

export function rememberRoomCode(code: string): void {
  localStorage.setItem(ROOM_CODE_KEY, code);
  const url = new URL(window.location.href);
  url.searchParams.set("room", code);
  window.history.replaceState({}, "", url);
}

export function shareUrl(code: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("room", code);
  return url.toString();
}

export async function ensureRoom(): Promise<Room> {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase 환경 변수가 없어요. .env.local을 확인하세요.");
  }

  const preferred = readRoomCodeFromUrl() ?? localStorage.getItem(ROOM_CODE_KEY);
  if (preferred) {
    const { data, error } = await supabase
      .from("rooms")
      .select("*")
      .eq("code", preferred.toUpperCase())
      .maybeSingle();
    if (error) throw error;
    if (data) {
      rememberRoomCode(data.code);
      return data;
    }
  }

  const code = makeRoomCode();
  const { data, error } = await supabase
    .from("rooms")
    .insert({ code, name: "우리 달력" })
    .select()
    .single();
  if (error) throw error;
  rememberRoomCode(data.code);
  return data;
}

export async function fetchNotes(roomId: string): Promise<CalendarNote[]> {
  const { data, error } = await supabase
    .from("calendar_notes")
    .select("*")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

export async function insertNote(
  roomId: string,
  date: string,
  text: string,
  startTime?: string,
  endTime?: string,
): Promise<CalendarNote> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from("calendar_notes")
    .insert({
      room_id: roomId,
      date,
      text,
      start_time: startTime ?? null,
      end_time: endTime ?? null,
      author_id: user?.id ?? null,
      author_name: displayName(user) || null,
    })
    .select()
    .single();
  if (error) throw error;
  return fromRow(data);
}

export async function deleteNote(id: string): Promise<void> {
  const { error } = await supabase.from("calendar_notes").delete().eq("id", id);
  if (error) throw error;
}

export function subscribeNotes(roomId: string, onChange: () => void) {
  return supabase
    .channel(`calendar-notes:${roomId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "calendar_notes",
        filter: `room_id=eq.${roomId}`,
      },
      () => {
        onChange();
      },
    )
    .subscribe();
}
