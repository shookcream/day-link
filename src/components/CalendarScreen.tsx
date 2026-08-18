import { useEffect, useRef, useState } from "react";
import {
  deleteNote as deleteRemoteNote,
  ensureRoom,
  fetchNotes,
  insertNote,
  shareUrl,
  subscribeNotes,
  type Room,
} from "../lib/calendarDb";
import { isSupabaseConfigured } from "../lib/supabase";
import type { CalendarNote } from "../types";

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
  onAdd: (text: string, startTime?: string, endTime?: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
};

function DayPanel({ date, notes, onAdd, onDelete, onClose }: DayPanelProps) {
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
          <li className="note-empty">등록된 일정이 없어요. 아래에 추가해 보세요.</li>
        )}
        {notes.map((note) => (
          <li key={note.id} className="note-item">
            <span className="note-dot" aria-hidden="true" />
            <div className="note-body">
              {(() => {
                // Backward compatibility: 이전에 저장된 `time` 필드가 있을 수 있어요.
                const legacyTime = (note as any).time as string | undefined;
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
            <button
              type="button"
              className="note-del"
              aria-label="삭제"
              onClick={() => onDelete(note.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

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
        <button type="button" className="btn primary add-note-btn" onClick={submit}>
          저장
        </button>
      </div>
    </aside>
  );
}

// ─── CalendarScreen ───────────────────────────────────────────────────────────

export default function CalendarScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [notes, setNotes] = useState<CalendarNote[]>([]);
  const [room, setRoom] = useState<Room | null>(null);
  const [status, setStatus] = useState("");
  const [copied, setCopied] = useState(false);

  const todayStr = today();

  useEffect(() => {
    let cancelled = false;

    async function boot() {
      if (!isSupabaseConfigured) {
        setStatus("Supabase 키가 없어요. .env.local을 확인한 뒤 개발 서버를 다시 켜 주세요.");
        return;
      }
      try {
        const nextRoom = await ensureRoom();
        if (cancelled) return;
        setRoom(nextRoom);
        const nextNotes = await fetchNotes(nextRoom.id);
        if (!cancelled) setNotes(nextNotes);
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
    if (!room) return;
    const channel = subscribeNotes(room.id, () => {
      void fetchNotes(room.id).then(setNotes);
    });
    return () => {
      void channel.unsubscribe();
    };
  }, [room]);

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

  async function addNote(text: string, startTime?: string, endTime?: string) {
    if (!selectedDate || !room) return;
    try {
      const note = await insertNote(room.id, selectedDate, text, startTime, endTime);
      setNotes((prev) => [...prev, note]);
      setStatus("");
    } catch (error) {
      console.error(error);
      setStatus("일정을 저장하지 못했어요.");
    }
  }

  async function deleteNote(id: string) {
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
      await navigator.clipboard.writeText(shareUrl(room.code));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setStatus("링크를 복사하지 못했어요. 주소창의 room 코드를 직접 보내 주세요.");
    }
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
  const selectedNotes = selectedDate
    ? notes
        .filter((n) => n.date === selectedDate)
        .sort((a, b) => a.createdAt - b.createdAt)
    : [];

  return (
    <div className={`cal-layout${selectedDate ? " has-panel" : ""}`}>
      {/* ── Calendar ── */}
      <section className="panel cal-panel">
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

        <div className="cal-share">
          <p>
            {room
              ? `공유 코드 ${room.code}`
              : "달력을 준비하는 중…"}
          </p>
          <button
            type="button"
            className="btn ghost cal-today-btn"
            onClick={() => void copyShareLink()}
            disabled={!room}
          >
            {copied ? "복사됨" : "링크 복사"}
          </button>
        </div>
        {status && <p className="form-error">{status}</p>}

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
            const dow = (startWeekday + day - 1) % 7;
            return (
              <button
                key={iso}
                type="button"
                role="gridcell"
                aria-label={`${month}월 ${day}일${isToday ? " 오늘" : ""}${hasNote ? ", 일정 있음" : ""}`}
                aria-pressed={isSelected}
                className={[
                  "cal-cell",
                  isToday ? "is-today" : "",
                  isSelected ? "is-selected" : "",
                  dow === 0 ? "is-sun" : "",
                  dow === 6 ? "is-sat" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => setSelectedDate(isSelected ? null : iso)}
              >
                <span className="cal-day-num">{day}</span>
                {hasNote && <span className="cal-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* ── Day panel ── */}
      {selectedDate && (
        <DayPanel
          date={selectedDate}
          notes={selectedNotes}
          onAdd={addNote}
          onDelete={deleteNote}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </div>
  );
}
