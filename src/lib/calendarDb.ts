import type { CalendarNote } from "../types";
import { avatarUrl, displayName } from "./auth";
import { isSupabaseConfigured, supabase } from "./supabase";
import type { Database } from "./database.types";

export type Room = Database["public"]["Tables"]["rooms"]["Row"];
export type MyRoom = Room & { role: "owner" | "member"; nickname: string };
export type RoomMember = {
  userId: string;
  role: "owner" | "member";
  displayName: string;
  avatarUrl?: string;
};
type NoteRow = Database["public"]["Tables"]["calendar_notes"]["Row"];

function makeRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function toDateKey(value: string): string {
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : String(value).slice(0, 10);
}

function toHm(value: string | null | undefined): string | undefined {
  if (value == null || value === "") return undefined;
  const match = String(value).match(/(\d{1,2}):(\d{2})/);
  if (!match) return undefined;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function fromRow(row: NoteRow): CalendarNote {
  return {
    id: row.id,
    date: toDateKey(row.date),
    startTime: toHm(row.start_time),
    endTime: toHm(row.end_time),
    text: row.text,
    authorName: row.author_name ?? undefined,
    authorId: row.author_id ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
  };
}

async function requireUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("로그인이 필요해요.");
  return user.id;
}

export function shareUrl(code: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("room", code);
  return url.toString();
}

export function clearRoomFromUrl(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.replaceState({}, "", url);
}

export function setRoomInUrl(code: string): void {
  const url = new URL(window.location.href);
  url.searchParams.set("room", code);
  window.history.replaceState({}, "", url);
}

export async function fetchPersonalNotes(): Promise<CalendarNote[]> {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase 환경 변수가 없어요. .env.local을 확인하세요.");
  }
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("calendar_notes")
    .select("*")
    .is("room_id", null)
    .eq("author_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromRow);
}

export async function fetchMemberNotes(
  authorId: string,
  roomId?: string | null,
): Promise<CalendarNote[]> {
  const grouped = await fetchNotesForAuthors([authorId], roomId);
  return grouped[authorId] ?? [];
}

export async function fetchNotesForAuthors(
  authorIds: string[],
  roomId?: string | null,
): Promise<Record<string, CalendarNote[]>> {
  const grouped: Record<string, CalendarNote[]> = {};
  for (const id of authorIds) grouped[id] = [];
  if (authorIds.length === 0) return grouped;

  const results = await Promise.all(
    authorIds.map(async (authorId) => {
      const personal = supabase
        .from("calendar_notes")
        .select("*")
        .eq("author_id", authorId)
        .is("room_id", null)
        .order("created_at", { ascending: true });
      const roomNotes = roomId
        ? supabase
            .from("calendar_notes")
            .select("*")
            .eq("author_id", authorId)
            .eq("room_id", roomId)
            .order("created_at", { ascending: true })
        : Promise.resolve({ data: [] as NoteRow[] | null, error: null });
      const [personalResult, roomResult] = await Promise.all([personal, roomNotes]);
      if (personalResult.error) throw personalResult.error;
      if (roomResult.error) throw roomResult.error;
      const byId = new Map<string, CalendarNote>();
      for (const row of [...(personalResult.data ?? []), ...(roomResult.data ?? [])]) {
        byId.set(row.id, fromRow(row));
      }
      return { authorId, notes: [...byId.values()].sort((a, b) => a.createdAt - b.createdAt) };
    }),
  );

  for (const result of results) grouped[result.authorId] = result.notes;
  return grouped;
}

export async function fetchRoomMembers(roomId: string): Promise<RoomMember[]> {
  const { data, error } = await supabase
    .from("room_members")
    .select("user_id, role, display_name, avatar_url")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    role: row.role === "owner" ? "owner" : "member",
    displayName: row.display_name || "멤버",
    avatarUrl: row.avatar_url ?? undefined,
  }));
}

function requireNickname(nickname: string): string {
  const trimmed = nickname.trim();
  if (!trimmed) throw new Error("이 방에서 쓸 별명을 적어 주세요.");
  if (trimmed.length > 12) throw new Error("별명은 12자 이내로 적어 주세요.");
  return trimmed;
}

export async function createRoom(name: string): Promise<Room> {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("방 이름을 적어 주세요.");
  const userId = await requireUserId();
  const code = makeRoomCode();
  const { data, error } = await supabase
    .from("rooms")
    .insert({ code, name: trimmed, created_by: userId })
    .select()
    .single();
  if (error) throw error;
  await saveMembership(data.id, "owner");
  return data;
}

export async function joinRoom(code: string): Promise<Room> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) throw new Error("공유 코드를 입력해 주세요.");
  const { data, error } = await supabase
    .from("rooms")
    .select("*")
    .eq("code", normalized)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error("그 코드의 방을 찾지 못했어요.");
  await saveMembership(data.id, "member");
  return data;
}

export async function setRoomNickname(roomId: string, nickname: string): Promise<void> {
  await saveMembership(roomId, "member", nickname);
}

async function saveMembership(
  roomId: string,
  role: "owner" | "member",
  nickname?: string,
): Promise<void> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("로그인이 필요해요.");
  const { data: existing, error: existingError } = await supabase
    .from("room_members")
    .select("role, display_name")
    .eq("room_id", roomId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (existingError) throw existingError;

  const avatar = avatarUrl(user) ?? null;
  if (existing) {
    const update: { avatar_url: string | null; display_name?: string } = {
      avatar_url: avatar,
    };
    if (nickname !== undefined) update.display_name = requireNickname(nickname);
    const { error } = await supabase
      .from("room_members")
      .update(update)
      .eq("room_id", roomId)
      .eq("user_id", user.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from("room_members").insert({
    room_id: roomId,
    user_id: user.id,
    role,
    display_name: nickname !== undefined ? requireNickname(nickname) : displayName(user) || "사용자",
    avatar_url: avatar,
  });
  if (error) throw error;
}

export async function fetchMyRooms(): Promise<MyRoom[]> {
  const userId = await requireUserId();
  const { data, error } = await supabase
    .from("room_members")
    .select("role, created_at, display_name, rooms(*)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;

  const rooms: MyRoom[] = [];
  for (const row of data ?? []) {
    const nested = row.rooms as Room | Room[] | null;
    const room = Array.isArray(nested) ? nested[0] : nested;
    if (!room) continue;
    rooms.push({
      ...room,
      role: row.role === "owner" ? "owner" : "member",
      nickname: row.display_name || "",
    });
  }
  return rooms;
}

export async function insertNote(
  roomId: string | null,
  date: string,
  text: string,
  startTime?: string,
  endTime?: string,
): Promise<CalendarNote> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("로그인이 필요해요.");
  const { data, error } = await supabase
    .from("calendar_notes")
    .insert({
      room_id: roomId,
      date,
      text,
      start_time: startTime ?? null,
      end_time: endTime ?? null,
      author_id: user.id,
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

export function subscribeNotes(
  filter: { roomId: string } | { userId: string },
  onChange: () => void,
) {
  const channelName =
    "roomId" in filter ? `calendar-notes:${filter.roomId}` : `personal-notes:${filter.userId}`;
  const realtimeFilter =
    "roomId" in filter
      ? `room_id=eq.${filter.roomId}`
      : `author_id=eq.${filter.userId}`;

  return supabase
    .channel(channelName)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "calendar_notes",
        filter: realtimeFilter,
      },
      () => {
        onChange();
      },
    )
    .subscribe();
}
