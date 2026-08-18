import { useEffect, useMemo, useState } from "react";
import CalendarScreen from "./components/CalendarScreen";
import CreateScreen from "./components/CreateScreen";
import LoginScreen from "./components/LoginScreen";
import RespondScreen from "./components/RespondScreen";
import ResultScreen from "./components/ResultScreen";
import { avatarUrl, displayName, signOut } from "./lib/auth";
import { useAuth } from "./lib/useAuth";
import { clearState, loadState, saveState } from "./storage";
import type { Appointment, Availability, Screen, Tab } from "./types";
import { slotKey } from "./utils/schedule";

const APPT_STEPS: { id: Screen; label: string; number: string }[] = [
  { id: "create", label: "만들기", number: "1" },
  { id: "respond", label: "누르기", number: "2" },
  { id: "result", label: "언제 되는지", number: "3" },
];

export default function App() {
  const { user, loading } = useAuth();
  const photo = avatarUrl(user);
  const name = displayName(user);
  const restored = useMemo(() => loadState(), []);
  const [tab, setTab] = useState<Tab>("calendar");
  const [screen, setScreen] = useState<Screen>(restored?.screen ?? "create");
  const [appointment, setAppointment] = useState<Appointment | null>(
    restored?.appointment ?? null,
  );
  const [responderId, setResponderId] = useState(
    restored?.responderId ?? restored?.appointment?.participants[0]?.id ?? "",
  );

  useEffect(() => {
    if (!appointment) return;
    saveState({ screen, appointment, responderId });
  }, [screen, appointment, responderId]);

  function startResponding(next: Appointment) {
    setAppointment(next);
    setResponderId(next.participants[0]?.id ?? "");
    setScreen("respond");
  }

  function setSlot(participantId: string, date: string, time: string, value: Availability) {
    setAppointment((current) => {
      if (!current) return current;
      const key = slotKey(date, time);
      const previous = current.responses[participantId]?.[key];
      const nextValue = previous === value ? undefined : value;
      const nextForPerson = { ...current.responses[participantId] };
      if (nextValue) nextForPerson[key] = nextValue;
      else delete nextForPerson[key];
      return {
        ...current,
        responses: { ...current.responses, [participantId]: nextForPerson },
      };
    });
  }

  function resetAll() {
    clearState();
    setAppointment(null);
    setResponderId("");
    setScreen("create");
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <rect x="4" y="6" width="14" height="14" rx="3.5" stroke="currentColor" strokeWidth="2" />
              <rect x="14" y="12" width="14" height="14" rx="3.5" stroke="currentColor" strokeWidth="2" />
            </svg>
          </span>
          <div>
            <p className="brand-name">데이링크</p>
            <p className="brand-tag">함께 쓰는 일정 & 약속 조율</p>
          </div>
        </div>

        {user && (
          <nav className="tab-nav" aria-label="메뉴">
            <button
              type="button"
              className={tab === "calendar" ? "tab-btn is-active" : "tab-btn"}
              onClick={() => setTab("calendar")}
            >
              📅 내 달력
            </button>
            <button
              type="button"
              className={tab === "schedule" ? "tab-btn is-active" : "tab-btn"}
              onClick={() => setTab("schedule")}
            >
              🤝 약속 조율
            </button>
          </nav>
        )}

        {user && tab === "schedule" && (
          <ol className="steps" aria-label="약속 조율 단계">
            {APPT_STEPS.map((step, index) => (
              <li
                key={step.id}
                className={
                  screen === step.id
                    ? "step is-current"
                    : APPT_STEPS.findIndex((item) => item.id === screen) > index
                      ? "step is-done"
                      : "step"
                }
              >
                <span className="step-num">{step.number}</span>
                <span>{step.label}</span>
              </li>
            ))}
          </ol>
        )}

        {user && (
          <div className="account">
            {photo ? (
              <img className="account-avatar" src={photo} alt="" />
            ) : (
              <span className="account-avatar is-fallback" aria-hidden="true">
                {name.slice(0, 1)}
              </span>
            )}
            <span className="account-name">{name}</span>
            <button
              type="button"
              className="btn ghost account-logout"
              onClick={() => void signOut()}
            >
              로그아웃
            </button>
          </div>
        )}
      </header>

      <main className="stage">
        {loading && (
          <section className="panel login-panel">
            <p className="eyebrow">Day Link</p>
            <h1>로그인 확인 중</h1>
            <p className="lede">구글 계정 상태를 확인하고 있어요.</p>
          </section>
        )}
        {!loading && !user && <LoginScreen />}
        {!loading && user && tab === "calendar" && <CalendarScreen />}
        {!loading && user && tab === "schedule" && screen === "create" && (
          <CreateScreen initial={appointment} onSubmit={startResponding} />
        )}
        {!loading && user && tab === "schedule" && screen === "respond" && appointment && (
          <RespondScreen
            appointment={appointment}
            responderId={responderId}
            onResponderChange={setResponderId}
            onSetSlot={setSlot}
            onShowResult={() => setScreen("result")}
            onBack={() => setScreen("create")}
          />
        )}
        {!loading && user && tab === "schedule" && screen === "result" && appointment && (
          <ResultScreen
            appointment={appointment}
            onEdit={() => setScreen("respond")}
            onRestart={resetAll}
          />
        )}
      </main>
    </div>
  );
}
