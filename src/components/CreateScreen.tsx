import { FormEvent, useMemo, useState } from "react";
import type { Appointment } from "../types";
import {
  buildTimes,
  createId,
  getThisWeekDates,
  slotKey,
  weekdayLabel,
} from "../utils/schedule";

type Props = {
  initial: Appointment | null;
  onSubmit: (appointment: Appointment) => void;
};

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

export default function CreateScreen({ initial, onSubmit }: Props) {
  const weekDates = useMemo(() => getThisWeekDates(), []);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [selectedDates, setSelectedDates] = useState<string[]>(() => {
    const kept = initial?.dates.filter((date) => weekDates.includes(date)) ?? [];
    return kept.length > 0 ? kept : weekDates.filter((_, index) => index >= 4);
  });
  const [startHour, setStartHour] = useState(
    initial?.times[0] ? Number(initial.times[0].slice(0, 2)) : 14,
  );
  const [endHour, setEndHour] = useState(
    initial?.times.length
      ? Number(initial.times[initial.times.length - 1].slice(0, 2)) + 1
      : 21,
  );
  const [nameDraft, setNameDraft] = useState("");
  const [names, setNames] = useState(
    initial?.participants.map((participant) => participant.name) ?? [],
  );
  const [error, setError] = useState("");

  const times = buildTimes(startHour, endHour);

  function toggleDate(date: string) {
    setSelectedDates((current) =>
      current.includes(date)
        ? current.filter((item) => item !== date)
        : [...current, date].sort(),
    );
  }

  function addName() {
    const next = nameDraft.trim();
    if (!next) return;
    if (names.includes(next)) {
      setError("이미 넣은 이름이에요.");
      return;
    }
    setNames((current) => [...current, next]);
    setNameDraft("");
    setError("");
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (selectedDates.length === 0) {
      setError("날짜를 하나 이상 고르세요.");
      return;
    }
    if (times.length === 0) {
      setError("끝나는 시간은 시작 시간보다 뒤여야 해요.");
      return;
    }
    if (names.length === 0) {
      setError("참여자 이름을 한 명 이상 적으세요.");
      return;
    }

    const dates = [...selectedDates].sort();
    const validKeys = new Set(
      dates.flatMap((date) => times.map((time) => slotKey(date, time))),
    );
    const participants = names.map((name) => {
      const existing = initial?.participants.find((item) => item.name === name);
      return existing ?? { id: createId(), name };
    });

    onSubmit({
      id: initial?.id ?? createId(),
      title: title.trim() || "이번 약속",
      dates,
      times,
      participants,
      responses: Object.fromEntries(
        participants.map((participant) => {
          const previous = initial?.responses[participant.id] ?? {};
          return [
            participant.id,
            Object.fromEntries(
              Object.entries(previous).filter(([key]) => validKeys.has(key)),
            ),
          ];
        }),
      ),
    });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <p className="eyebrow">① 약속 만들기</p>
        <h1>이번 주 칸을 만들고 이름을 적어요</h1>
        <p className="lede">
          매일 쓰는 달력이 아니라, 이번 한 건만 맞추면 됩니다. 날짜와 시간 칸을 고른 뒤
          누가 응답할지 적어 주세요.
        </p>
      </div>

      <form className="stack" onSubmit={handleSubmit}>
        <label className="field">
          <span>약속 이름</span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="예: 주말 브런치, 과 모임"
            maxLength={40}
          />
        </label>

        <fieldset className="field">
          <legend>이번 주 날짜</legend>
          <div className="chip-row">
            {weekDates.map((date) => {
              const [, month, day] = date.split("-");
              const pressed = selectedDates.includes(date);
              return (
                <button
                  key={date}
                  type="button"
                  className={pressed ? "chip is-on" : "chip"}
                  aria-pressed={pressed}
                  onClick={() => toggleDate(date)}
                >
                  <strong>{weekdayLabel(date)}</strong>
                  <span>
                    {Number(month)}/{Number(day)}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="hour-row">
          <label className="field">
            <span>시작</span>
            <select
              value={startHour}
              onChange={(event) => setStartHour(Number(event.target.value))}
            >
              {HOURS.map((hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <span className="hour-dash" aria-hidden="true">
            →
          </span>
          <label className="field">
            <span>끝</span>
            <select
              value={endHour}
              onChange={(event) => setEndHour(Number(event.target.value))}
            >
              {HOURS.map((hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
              <option value={24}>24:00</option>
            </select>
          </label>
          <p className="hint">{times.length}칸 · 1시간 단위</p>
        </div>

        <fieldset className="field">
          <legend>참여자</legend>
          <div className="name-add">
            <input
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  addName();
                }
              }}
              placeholder="이름 적고 추가"
              maxLength={12}
            />
            <button type="button" className="btn ghost" onClick={addName}>
              추가
            </button>
          </div>
          {names.length > 0 && (
            <ul className="name-list">
              {names.map((name) => (
                <li key={name} className="name-tag">
                  {name}
                  <button
                    type="button"
                    aria-label={`${name} 빼기`}
                    onClick={() => setNames((current) => current.filter((item) => item !== name))}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn primary">
          응답하러 가기
        </button>
      </form>
    </section>
  );
}
