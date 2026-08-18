import { useState } from "react";
import type { Appointment } from "../types";
import { AVAILABILITY_LABEL } from "../types";
import {
  dateHeading,
  getOverlapSlots,
  getUnconfirmed,
  isEveryoneAvailable,
  namesByStatus,
  slotKey,
  timeRangeLabel,
  unansweredCount,
} from "../utils/schedule";

type Props = {
  appointment: Appointment;
  onEdit: () => void;
  onRestart: () => void;
};

export default function ResultScreen({ appointment, onEdit, onRestart }: Props) {
  const [showPeople, setShowPeople] = useState(true);
  const overlap = getOverlapSlots(appointment);
  const unconfirmed = getUnconfirmed(appointment);

  return (
    <section className="panel wide">
      <div className="panel-head">
        <p className="eyebrow">③ 결과 보기</p>
        <h1>{appointment.title}</h1>
        <p className="lede">함께 비는 칸과, 아직 안 누른 사람을 한눈에 확인하세요.</p>
      </div>

      <div className="result-cards">
        <article className="stat-card">
          <p className="stat-label">모두 가능한 시간</p>
          {overlap.length === 0 ? (
            <p className="empty-note">아직 겹치는 칸이 없어요. 다시 고치거나 미확인 응답을 기다려 보세요.</p>
          ) : (
            <ul className="overlap-list">
              {overlap.map((slot) => {
                const heading = dateHeading(slot.date);
                return (
                  <li key={slot.key}>
                    <strong>
                      {heading.weekday} {heading.monthDay}
                    </strong>
                    <span>{timeRangeLabel(slot.time)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </article>

        <article className="stat-card">
          <p className="stat-label">미확인</p>
          {unconfirmed.length === 0 ? (
            <p className="empty-note">모두 칸을 채웠어요.</p>
          ) : (
            <ul className="people-pending">
              {unconfirmed.map((person) => (
                <li key={person.id}>
                  <strong>{person.name}</strong>
                  <span>{unansweredCount(appointment, person.id)}칸 안 누름</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>

      <div className="toolbar">
        <p className="legend">
          <span className="dot overlap" /> 함께 가능
          <span className="dot available" /> 가능
          <span className="dot unavailable" /> 불가
          <span className="dot undecided" /> 미정
        </p>
        <button
          type="button"
          className={showPeople ? "btn ghost is-on" : "btn ghost"}
          aria-pressed={showPeople}
          onClick={() => setShowPeople((value) => !value)}
        >
          {showPeople ? "참여자 숨기기" : "참여자 보기"}
        </button>
      </div>

      <div className="grid-scroll">
        <table className="schedule result">
          <thead>
            <tr>
              <th className="time-col">시간</th>
              {appointment.dates.map((date) => {
                const heading = dateHeading(date);
                return (
                  <th key={date}>
                    <span className="day-name">{heading.weekday}</span>
                    <span className="day-num">{heading.monthDay}</span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {appointment.times.map((time) => (
              <tr key={time}>
                <th className="time-col">{timeRangeLabel(time)}</th>
                {appointment.dates.map((date) => {
                  const key = slotKey(date, time);
                  const everyone = isEveryoneAvailable(appointment, key);
                  const grouped = namesByStatus(appointment, key);
                  return (
                    <td key={key} className={everyone ? "overlap-cell" : undefined}>
                      {everyone && <p className="overlap-flag">함께 가능</p>}
                      {showPeople ? (
                        <ul className="who-in-cell">
                          {grouped.available.map((name) => (
                            <li key={`ok-${name}`} className="pill available">
                              {name} · {AVAILABILITY_LABEL.available}
                            </li>
                          ))}
                          {grouped.unavailable.map((name) => (
                            <li key={`no-${name}`} className="pill unavailable">
                              {name} · {AVAILABILITY_LABEL.unavailable}
                            </li>
                          ))}
                          {grouped.undecided.map((name) => (
                            <li key={`maybe-${name}`} className="pill undecided">
                              {name} · {AVAILABILITY_LABEL.undecided}
                            </li>
                          ))}
                          {grouped.pending.map((name) => (
                            <li key={`wait-${name}`} className="pill pending">
                              {name} · 미정
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="count-line">
                          가능 {grouped.available.length} · 불가 {grouped.unavailable.length} · 미정{" "}
                          {grouped.undecided.length + grouped.pending.length}
                        </p>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="actions split">
        <button type="button" className="btn ghost" onClick={onRestart}>
          새 약속 만들기
        </button>
        <button type="button" className="btn primary" onClick={onEdit}>
          다시 고치기
        </button>
      </div>
    </section>
  );
}
