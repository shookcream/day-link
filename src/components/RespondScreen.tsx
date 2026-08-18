import type { Appointment, Availability } from "../types";
import { AVAILABILITY_LABEL } from "../types";
import {
  dateHeading,
  getSlotStatus,
  slotKey,
  timeRangeLabel,
  unansweredCount,
} from "../utils/schedule";

type Props = {
  appointment: Appointment;
  responderId: string;
  onResponderChange: (id: string) => void;
  onSetSlot: (participantId: string, date: string, time: string, value: Availability) => void;
  onShowResult: () => void;
  onBack: () => void;
};

const STATUSES: Availability[] = ["available", "unavailable", "undecided"];

export default function RespondScreen({
  appointment,
  responderId,
  onResponderChange,
  onSetSlot,
  onShowResult,
  onBack,
}: Props) {
  const leftover = unansweredCount(appointment, responderId);
  const total = appointment.dates.length * appointment.times.length;

  return (
    <section className="panel wide">
      <div className="panel-head">
        <p className="eyebrow">② 3버튼 응답</p>
        <h1>{appointment.title}</h1>
        <p className="lede">
          지금 응답하는 사람을 고른 뒤, 칸마다 가능 / 불가 / 미정 중 하나만 누르세요. 아직 안
          누른 칸은 미정으로 보여요.
        </p>
      </div>

      <div className="who-row" role="tablist" aria-label="지금 응답하는 사람">
        {appointment.participants.map((participant) => {
          const pending = unansweredCount(appointment, participant.id);
          return (
            <button
              key={participant.id}
              type="button"
              role="tab"
              aria-selected={responderId === participant.id}
              className={responderId === participant.id ? "who is-on" : "who"}
              onClick={() => onResponderChange(participant.id)}
            >
              {participant.name}
              <small>{pending === 0 ? "완료" : `${pending}칸 남음`}</small>
            </button>
          );
        })}
      </div>

      <p className="progress">
        {total - leftover}/{total}칸 응답
      </p>

      <div className="grid-scroll">
        <table className="schedule">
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
                  const status = getSlotStatus(appointment, responderId, key);
                  return (
                    <td key={key}>
                      <div className="trio" role="group" aria-label={`${date} ${time}`}>
                        {STATUSES.map((value) => (
                          <button
                            key={value}
                            type="button"
                            className={
                              status === value
                                ? `seg ${value} is-on`
                                : status === null && value === "undecided"
                                  ? "seg undecided is-pending"
                                  : `seg ${value}`
                            }
                            aria-pressed={status === value}
                            onClick={() => onSetSlot(responderId, date, time, value)}
                          >
                            {AVAILABILITY_LABEL[value]}
                          </button>
                        ))}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="actions split">
        <button type="button" className="btn ghost" onClick={onBack}>
          칸 다시 만들기
        </button>
        <button type="button" className="btn primary" onClick={onShowResult}>
          결과 보기
        </button>
      </div>
    </section>
  );
}
