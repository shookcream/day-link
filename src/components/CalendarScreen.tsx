import { useEffect, useRef, useState } from "react";
import {
  clearRoomFromUrl,
  createRoom,
  deleteNote as deleteRemoteNote,
  fetchMemberNotes,
  fetchMyRooms,
  fetchNotesForAuthors,
  fetchPersonalNotes,
  fetchRoomMembers,
  insertNote,
  joinRoom,
  setRoomInUrl,
  setRoomNickname,
  subscribeNotes,
  type MyRoom,
  type Room,
  type RoomMember,
} from "../lib/calendarDb";
import { isSupabaseConfigured } from "../lib/supabase";
import { useAuth } from "../lib/useAuth";
import type { CalendarNote } from "../types";
import {
  commonFreeSlots,
  datesWithCommonFreeSlots,
  hourlySlots,
} from "../utils/overlap";

// ─── helpers ─────────────────────────────────────────────────────────────────

function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function today(): string {
  const d = new Date();
  return toISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** 0=Sun weekday of the 1st */
function firstWeekday(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay();
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

// ─── DayPanel ────────────────────────────────────────────────────────────────

type DayPanelProps = {
  date: string;
  notes: CalendarNote[];
  readOnly?: boolean;
  onAdd: (text: string, startTime?: string, endTime?: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
};

function DayPanel({ date, notes, readOnly = false, onAdd, onDelete, onClose }: DayPanelProps) {
  const [draft, setDraft] = useState("");
  const [startTimeValue, setStartTimeValue] = useState<string>("");
  const [endTimeValue, setEndTimeValue] = useState<string>("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [date]);

  const [y, m, d] = date.split("-").map(Number);
  const label = `${y}년 ${m}월 ${d}일 (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`;
  const todayDate = today();

  function submit() {
    const text = draft.trim();
    if (!text) return;
    onAdd(
      text,
      startTimeValue || undefined,
      endTimeValue || undefined,
    );
    setDraft("");
    setStartTimeValue("");
    setEndTimeValue("");
  }

  return (
    <aside className="day-panel" role="complementary" aria-label={`${label} 일정`}>
      <div className="day-panel-head">
        <div>
          <p className="day-panel-date">{label}</p>
          {date === todayDate && <span className="today-badge">오늘</span>}
        </div>
        <button type="button" className="close-btn" aria-label="닫기" onClick={onClose}>
          ×
        </button>
      </div>

      <ul className="note-list" aria-live="polite">
        {notes.length === 0 && (
          <li className="note-empty">
            {readOnly ? "이 멤버가 남긴 일정이 없어요." : "등록된 일정이 없어요. 아래에 추가해 보세요."}
          </li>
        )}
        {notes.map((note) => (
          <li key={note.id} className="note-item">
            <span className="note-dot" aria-hidden="true" />
            <div className="note-body">
              {(() => {
                const legacyTime = (note as { time?: string }).time;
                const start = note.startTime;
                const end = note.endTime;
                const badgeText =
                  start && end ? `${start}~${end}` : start ?? end ?? legacyTime;
                return badgeText ? (
                  <span className="note-time">{badgeText}</span>
                ) : null;
              })()}
              <p className="note-text">{note.text}</p>
              {note.authorName && <p className="note-author">{note.authorName}</p>}
            </div>
            {!readOnly && (
              <button
                type="button"
                className="note-del"
                aria-label="삭제"
                onClick={() => onDelete(note.id)}
              >
                ×
              </button>
            )}
          </li>
        ))}
      </ul>

      {!readOnly && (
      <div className="note-add">
        <div className="note-time-range-field" aria-label="시간 범위">
          <label className="note-time-field">
            <span className="note-time-label">시작</span>
            <input
              type="time"
              value={startTimeValue}
              onChange={(e) => setStartTimeValue(e.target.value)}
            />
          </label>
          <label className="note-time-field">
            <span className="note-time-label is-end-label">끝</span>
            <input
              type="time"
              value={endTimeValue}
              onChange={(e) => setEndTimeValue(e.target.value)}
            />
          </label>
        </div>
        <div className="note-composer">
          <textarea
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                submit();
              }
            }}
            placeholder="일정 메모를 적어요 (Enter로 저장, Shift+Enter 줄바꿈)"
            rows={3}
          />
          <button type="button" className="btn ghost add-note-btn" onClick={submit}>
            저장
          </button>
        </div>
      </div>
      )}
    </aside>
  );
}

type OverlapDayPanelProps = {
  date: string;
  slots: string[];
  memberCount: number;
  onClose: () => void;
};

function OverlapDayPanel({ date, slots, memberCount, onClose }: OverlapDayPanelProps) {
  const [y, m, d] = date.split("-").map(Number);
  const label = `${y}년 ${m}월 ${d}일 (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`;
  const todayDate = today();
  const freeSet = new Set(slots);
  const busySet = new Set(hourlySlots().filter((item) => !freeSet.has(item)));

  return (
    <aside className="day-panel" role="complementary" aria-label={`${label} 가능한 시간`}>
      <div className="day-panel-head">
        <div>
          <p className="day-panel-date">{label}</p>
          {date === todayDate && <span className="today-badge">오늘</span>}
        </div>
        <button type="button" className="close-btn" aria-label="닫기" onClick={onClose}>
          ×
        </button>
      </div>
      <p className="lede">
        선택한 멤버 {memberCount}명 기준, 진한 칸은 누군가 일정이 있어 어려운 시간이에요.
      </p>
      <div className="overlap-timetable" role="table" aria-label="시간표">
        <div className="tt-head" role="row">
          <span>시간</span>
          <span>가능 여부</span>
        </div>
        {hourlySlots().map((slot) => {
          const isBusy = busySet.has(slot);
          return (
            <div
              key={slot}
              role="row"
              className={isBusy ? "tt-row is-busy" : "tt-row is-open"}
            >
              <span className="tt-time">{slot}</span>
              <span className="tt-bar" />
            </div>
          );
        })}
      </div>
      {slots.length === 0 && (
        <p className="note-empty">이 날은 선택한 멤버가 모두 비는 시간이 없어요.</p>
      )}
    </aside>
  );
}

// ─── CalendarScreen ───────────────────────────────────────────────────────────

type RoomForm = "idle" | "create" | "join";

export default function CalendarScreen() {
  const { user } = useAuth();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [notes, setNotes] = useState<CalendarNote[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [roomForm, setRoomForm] = useState<RoomForm>("idle");
  const [roomName, setRoomName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const [myRooms, setMyRooms] = useState<MyRoom[]>([]);
  const [members, setMembers] = useState<RoomMember[]>([]);
  const [selectedMember, setSelectedMember] = useState<RoomMember | null>(null);
  const [overlapMode, setOverlapMode] = useState(false);
  const [overlapMemberIds, setOverlapMemberIds] = useState<string[]>([]);
  const [notesByAuthor, setNotesByAuthor] = useState<Record<string, CalendarNote[]>>({});

  const todayStr = today();
  const showRoomRail = !selectedDate;

  async function loadNotes(nextRoom: Room | null, member: RoomMember | null = null) {
    if (nextRoom && member) {
      setNotes(await fetchMemberNotes(member.userId, nextRoom.id));
      return;
    }
    if (nextRoom) {
      setNotes([]);
      return;
    }
    setNotes(await fetchPersonalNotes());
  }

  async function refreshMyRooms() {
    const rooms = await fetchMyRooms();
    setMyRooms(rooms);
  }

  async function loadOverlapNotes(nextMembers: RoomMember[], roomId?: string | null) {
    setNotesByAuthor(
      await fetchNotesForAuthors(
        nextMembers.map((member) => member.userId),
        roomId ?? room?.id,
      ),
    );
  }

  async function enterRoom(nextRoom: Room) {
    const nextMembers = await fetchRoomMembers(nextRoom.id);
    setRoom(nextRoom);
    setMembers(nextMembers);
    setSelectedMember(null);
    setOverlapMode(false);
    setOverlapMemberIds([]);
    setNotesByAuthor({});
    setRoomForm("idle");
    setSelectedDate(null);
    setNotes([]);
    setRoomInUrl(nextRoom.code);
    setNickname(nextMembers.find((member) => member.userId === user?.id)?.displayName ?? "");
    setStatus("");
  }

  async function openOverlap() {
    if (!room) return;
    const currentUserId = selectedMember?.userId ?? user?.id;
    if (currentUserId && notes.length > 0) {
      setNotesByAuthor((prev) => ({ ...prev, [currentUserId]: notes }));
    }
    setOverlapMode(true);
    setSelectedMember(null);
    setSelectedDate(null);
    try {
      const nextMembers = await fetchRoomMembers(room.id);
      setMembers(nextMembers);
      setOverlapMemberIds((current) => {
        const valid = current.filter((id) => nextMembers.some((member) => member.userId === id));
        return valid.length > 0 ? valid : nextMembers.map((member) => member.userId);
      });
      await loadOverlapNotes(nextMembers, room.id);
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("참여자 일정을 불러오지 못했어요.");
    }
  }

  function toggleOverlapMember(userId: string) {
    setOverlapMemberIds((current) => {
      if (current.includes(userId)) {
        if (current.length === 1) return current;
        return current.filter((id) => id !== userId);
      }
      return [...current, userId];
    });
  }

  function showMemberPicker() {
    setOverlapMode(false);
    setSelectedMember(null);
    setSelectedDate(null);
    setNotes([]);
  }

  async function selectMember(member: RoomMember) {
    setOverlapMode(false);
    setSelectedMember(member);
    setSelectedDate(null);
    try {
      setNotes(await fetchMemberNotes(member.userId, room?.id));
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("멤버 일정을 불러오지 못했어요.");
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (!isSupabaseConfigured) {
        setStatus("Supabase 키가 없어요. .env.local을 확인한 뒤 개발 서버를 다시 켜 주세요.");
        return;
      }
      try {
        const nextNotes = await fetchPersonalNotes();
        const rooms = await fetchMyRooms();
        if (!cancelled) {
          setRoom(null);
          setNotes(nextNotes);
          setMyRooms(rooms);
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) setStatus("달력을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    }

    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (overlapMode && room && members.length > 0) {
      void loadOverlapNotes(members, room.id).catch(console.error);
      const refetch = () => {
        void loadOverlapNotes(members, room.id).catch(console.error);
      };
      const channels = [
        ...members.map((member) => subscribeNotes({ userId: member.userId }, refetch)),
        subscribeNotes({ roomId: room.id }, refetch),
      ];
      return () => {
        for (const channel of channels) void channel.unsubscribe();
      };
    }
    if (room && selectedMember) {
      const channel = subscribeNotes({ userId: selectedMember.userId }, () => {
        void fetchMemberNotes(selectedMember.userId, room.id).then(setNotes);
      });
      return () => {
        void channel.unsubscribe();
      };
    }
    if (room || !user) return;
    const channel = subscribeNotes({ userId: user.id }, () => {
      void fetchPersonalNotes().then(setNotes);
    });
    return () => {
      void channel.unsubscribe();
    };
  }, [room, selectedMember, user, overlapMode, members]);

  function prevMonth() {
    if (month === 1) {
      setYear((y) => y - 1);
      setMonth(12);
    } else {
      setMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (month === 12) {
      setYear((y) => y + 1);
      setMonth(1);
    } else {
      setMonth((m) => m + 1);
    }
  }

  function goToday() {
    const n = new Date();
    setYear(n.getFullYear());
    setMonth(n.getMonth() + 1);
    setSelectedDate(todayStr);
  }

  const viewingOwnCalendar = !selectedMember || selectedMember.userId === user?.id;

  async function addNote(text: string, startTime?: string, endTime?: string) {
    if (!selectedDate || !viewingOwnCalendar) return;
    try {
      const note = await insertNote(null, selectedDate, text, startTime, endTime);
      setNotes((prev) => [...prev, note]);
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("일정을 저장하지 못했어요.");
    }
  }

  async function deleteNote(id: string) {
    if (!viewingOwnCalendar) return;
    try {
      await deleteRemoteNote(id);
      setNotes((prev) => prev.filter((note) => note.id !== id));
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("일정을 지우지 못했어요.");
    }
  }

  async function copyShareLink() {
    if (!room) return;
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setStatus("코드를 복사하지 못했어요. 공유 코드를 직접 알려 주세요.");
    }
  }

  async function handleCreateRoom() {
    try {
      const nextRoom = await createRoom(roomName);
      setRoomName("");
      await refreshMyRooms();
      await enterRoom(nextRoom);
    } catch (error) {
      console.error(error);
      setStatus(error instanceof Error ? error.message : "방을 만들지 못했어요.");
    }
  }

  async function handleJoinRoom() {
    try {
      const nextRoom = await joinRoom(joinCode);
      setJoinCode("");
      await refreshMyRooms();
      await enterRoom(nextRoom);
    } catch (error) {
      console.error(error);
      setStatus(error instanceof Error ? error.message : "방에 들어가지 못했어요.");
    }
  }

  async function handleSaveNickname() {
    if (!room) return;
    try {
      await setRoomNickname(room.id, nickname);
      const nextMembers = await fetchRoomMembers(room.id);
      setMembers(nextMembers);
      if (selectedMember?.userId === user?.id) {
        const mine = nextMembers.find((member) => member.userId === user?.id);
        if (mine) setSelectedMember(mine);
      }
      await refreshMyRooms();
      setStatus("별명을 저장했어요.");
    } catch (error) {
      console.error(error);
      setStatus(error instanceof Error ? error.message : "별명을 저장하지 못했어요.");
    }
  }

  async function goToPersonalCalendar() {
    setRoom(null);
    setMembers([]);
    setSelectedMember(null);
    setOverlapMode(false);
    setOverlapMemberIds([]);
    setNotesByAuthor({});
    setSelectedDate(null);
    setRoomForm("idle");
    clearRoomFromUrl();
    try {
      await loadNotes(null);
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("내 달력을 불러오지 못했어요.");
    }
  }

  function openCreateForm() {
    setSelectedDate(null);
    setRoomForm("create");
    setStatus("");
  }

  function openJoinForm() {
    setSelectedDate(null);
    setRoomForm("join");
    setStatus("");
  }

  // Build calendar grid
  const totalDays = daysInMonth(year, month);
  const startWeekday = firstWeekday(year, month);
  const cells: (number | null)[] = [
    ...Array(startWeekday).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  // pad to complete last row
  while (cells.length % 7 !== 0) cells.push(null);

  const noteDateSet = new Set(notes.map((n) => n.date));
  const overlapIds = overlapMemberIds.filter((id) => members.some((member) => member.userId === id));
  const monthDates = Array.from({ length: totalDays }, (_, i) => toISO(year, month, i + 1));
  const freeDateSet = overlapMode
    ? datesWithCommonFreeSlots(monthDates, overlapIds, notesByAuthor)
    : new Set<string>();
  const selectedNotes = selectedDate
    ? notes
        .filter((n) => n.date === selectedDate)
        .sort((a, b) => a.createdAt - b.createdAt)
    : [];
  const selectedFreeSlots =
    overlapMode && selectedDate ? commonFreeSlots(overlapIds, notesByAuthor, selectedDate) : [];
  const showCalendar = overlapMode || !room || Boolean(selectedMember);

  return (
    <div className={`cal-layout${selectedDate || showRoomRail ? " has-panel" : ""}`}>
      {/* ── Calendar ── */}
      <section className="panel cal-panel">
        {showCalendar && (
        <div className="cal-header">
          <button type="button" className="cal-nav" aria-label="이전 달" onClick={prevMonth}>
            ‹
          </button>
          <h2 className="cal-title">
            {year}년 {month}월
          </h2>
          <button type="button" className="cal-nav" aria-label="다음 달" onClick={nextMonth}>
            ›
          </button>
          <button type="button" className="btn ghost cal-today-btn" onClick={goToday}>
            오늘
          </button>
        </div>
        )}

        <div className="cal-share">
          <p>
            {room
              ? overlapMode
                ? `${room.name} · 약속 조율`
                : selectedMember
                  ? `${room.name} · ${selectedMember.displayName}의 달력`
                  : `${room.name} · 멤버 선택`
              : "내 달력"}
          </p>
          {room && (
            <div className="cal-share-actions">
              <button
                type="button"
                className={
                  !overlapMode && !selectedMember
                    ? "btn primary cal-today-btn"
                    : "btn ghost cal-today-btn"
                }
                onClick={showMemberPicker}
              >
                멤버 목록
              </button>
              <button
                type="button"
                className={overlapMode ? "btn primary cal-today-btn" : "btn ghost cal-today-btn"}
                onClick={() => void openOverlap()}
              >
                약속 조율
              </button>
            </div>
          )}
        </div>
        {status && <p className="form-error">{status}</p>}
        {overlapMode && (
          <>
            <p className="overlap-legend">
              조율할 멤버를 고르세요. 진한 날짜는 고른 멤버가 모두 비는 시간이 없는 날이에요.
            </p>
            <ul className="overlap-members">
              {members.map((member) => {
                const selected = overlapIds.includes(member.userId);
                return (
                  <li key={member.userId}>
                    <button
                      type="button"
                      className={selected ? "overlap-member is-on" : "overlap-member"}
                      aria-pressed={selected}
                      onClick={() => toggleOverlapMember(member.userId)}
                    >
                      {member.avatarUrl ? (
                        <img src={member.avatarUrl} alt="" className="overlap-member-avatar" />
                      ) : (
                        <span className="overlap-member-avatar is-fallback">
                          {member.displayName.slice(0, 1)}
                        </span>
                      )}
                      {member.displayName}
                      {member.userId === user?.id ? " (나)" : ""}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        {room && !selectedMember && !overlapMode ? (
          <div className="member-picker">
            <p className="eyebrow">참여자</p>
            <h2>누구의 일정을 볼까요?</h2>
            <p className="lede">멤버를 고르면 그 사람이 메모한 달력이 열려요.</p>
            {members.length === 0 ? (
              <p className="empty-note">아직 참여자가 없어요.</p>
            ) : (
              <ul className="member-list">
                {members.map((member) => (
                  <li key={member.userId}>
                    <button type="button" className="member-card" onClick={() => void selectMember(member)}>
                      {member.avatarUrl ? (
                        <img src={member.avatarUrl} alt="" className="member-avatar" />
                      ) : (
                        <span className="member-avatar is-fallback">{member.displayName.slice(0, 1)}</span>
                      )}
                      <span className="member-meta">
                        <strong>
                          {member.displayName}
                          {member.userId === user?.id ? " (나)" : ""}
                        </strong>
                        <span>{member.role === "owner" ? "방장" : "멤버"}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
        <div className="cal-grid" role="grid" aria-label={`${year}년 ${month}월 달력`}>
          {WEEKDAYS.map((wd) => (
            <div key={wd} className="cal-wd" role="columnheader">
              {wd}
            </div>
          ))}
          {cells.map((day, idx) => {
            if (!day) return <div key={`empty-${idx}`} className="cal-cell empty" />;
            const iso = toISO(year, month, day);
            const isToday = iso === todayStr;
            const isSelected = iso === selectedDate;
            const hasNote = noteDateSet.has(iso);
            const isBusy = overlapMode && !freeDateSet.has(iso);
            const dow = (startWeekday + day - 1) % 7;
            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                aria-label={`${month}월 ${day}일${isToday ? " 오늘" : ""}${overlapMode ? (isBusy ? ", 전원 불가" : ", 가능한 시간 있음") : ""}${hasNote ? ", 일정 있음" : ""}`}
                aria-pressed={isSelected}
                className={[
                  "cal-cell",
                  isToday ? "is-today" : "",
                  isSelected ? "is-selected" : "",
                  isBusy ? "is-busy" : "",
                  dow === 0 ? "is-sun" : "",
                  dow === 6 ? "is-sat" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => setSelectedDate(isSelected ? null : iso)}
              >
                <span className="cal-day-num">{day}</span>
                {!overlapMode && hasNote && <span className="cal-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        )}
      </section>

      {/* ── Day panel ── */}
      {overlapMode && selectedDate && (
        <OverlapDayPanel
          date={selectedDate}
          slots={selectedFreeSlots}
          memberCount={overlapIds.length}
          onClose={() => setSelectedDate(null)}
        />
      )}
      {selectedDate && selectedMember && !overlapMode && (
        <DayPanel
          date={selectedDate}
          notes={selectedNotes}
          readOnly={!viewingOwnCalendar}
          onAdd={addNote}
          onDelete={deleteNote}
          onClose={() => setSelectedDate(null)}
        />
      )}
      {selectedDate && !room && (
        <DayPanel
          date={selectedDate}
          notes={selectedNotes}
          onAdd={addNote}
          onDelete={deleteNote}
          onClose={() => setSelectedDate(null)}
        />
      )}

      {!selectedDate && (
        <aside className="room-rail" aria-label="방">
          {room && roomForm === "idle" && (
            <>
              <p className="eyebrow">공유 방</p>
              <h2>{room.name}</h2>
              <p className="lede room-code-row">
                <span>공유 코드: {room.code}</span>
                <button type="button" className="btn ghost code-copy-btn" onClick={() => void copyShareLink()}>
                  {copied ? "복사됨" : "복사"}
                </button>
              </p>
              <label className="field">
                <span>내 별명</span>
                <div className="nickname-input">
                  <input
                    value={nickname}
                    onChange={(event) => setNickname(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void handleSaveNickname();
                      }
                    }}
                    placeholder="이 방에서 불릴 이름"
                    maxLength={12}
                  />
                  <button type="button" className="btn ghost nickname-save" onClick={() => void handleSaveNickname()}>
                    저장
                  </button>
                </div>
              </label>
              <button type="button" className="btn ghost" onClick={() => void goToPersonalCalendar()}>
                내 달력으로
              </button>
            </>
          )}

          {roomForm === "create" && (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                void handleCreateRoom();
              }}
            >
              <p className="eyebrow">방 만들기</p>
              <h2>새 공유 방</h2>
              <p className="lede">방 이름을 정하면 공유 코드가 만들어져요.</p>
              <label className="field">
                <span>방 이름</span>
                <input
                  value={roomName}
                  onChange={(event) => setRoomName(event.target.value)}
                  placeholder="예: 주말 약속"
                  maxLength={30}
                  autoFocus
                />
              </label>
              <button type="submit" className="btn primary">
                방 만들기
              </button>
              <button type="button" className="btn ghost" onClick={() => setRoomForm("idle")}>
                취소
              </button>
            </form>
          )}

          {roomForm === "join" && (
            <form
              className="stack"
              onSubmit={(event) => {
                event.preventDefault();
                void handleJoinRoom();
              }}
            >
              <p className="eyebrow">방 참여하기</p>
              <h2>공유 코드로 들어가기</h2>
              <p className="lede">친구가 알려 준 6자리 코드를 입력하세요.</p>
              <label className="field">
                <span>공유 코드</span>
                <input
                  value={joinCode}
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  placeholder="예: K7P2QM"
                  maxLength={8}
                  autoFocus
                />
              </label>
              <button type="submit" className="btn primary">
                참여하기
              </button>
              <button type="button" className="btn ghost" onClick={() => setRoomForm("idle")}>
                취소
              </button>
            </form>
          )}

          {!room && roomForm === "idle" && (
            <>
              <p className="eyebrow">공유 방</p>
              <h2>친구와 같이 보기</h2>
              <p className="lede">
                왼쪽은 나만의 달력이에요. 방을 만들거나 코드로 들어가면 일정을 함께 볼 수 있어요.
              </p>
              <button type="button" className="btn ghost" onClick={openCreateForm}>
                방 만들기
              </button>
              <button type="button" className="btn ghost" onClick={openJoinForm}>
                방 참여하기
              </button>
            </>
          )}

          {roomForm === "idle" && (
            <div className="my-rooms">
              <p className="stat-label">내 방</p>
              {myRooms.length === 0 ? (
                <p className="empty-note">아직 만든 방이 없어요.</p>
              ) : (
                <ul className="my-rooms-list">
                  {myRooms.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={item.id === room?.id ? "my-room is-on" : "my-room"}
                        onClick={() => void enterRoom(item)}
                      >
                        <strong>{item.name}</strong>
                        <span>
                          {item.code}
                          {item.role === "owner" ? " · 내가 만듦" : " · 참여"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
