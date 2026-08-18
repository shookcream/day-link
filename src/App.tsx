import CalendarScreen from "./components/CalendarScreen";
import LoginScreen from "./components/LoginScreen";
import { avatarUrl, displayName, signOut } from "./lib/auth";
import { useAuth } from "./lib/useAuth";

export default function App() {
  const { user, loading } = useAuth();
  const photo = avatarUrl(user);
  const name = displayName(user);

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
        {!loading && user && <CalendarScreen />}
      </main>
    </div>
  );
}
