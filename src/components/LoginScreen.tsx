import { useState } from "react";
import { readAuthErrorFromUrl, signInWithGoogle } from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";

export default function LoginScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(readAuthErrorFromUrl() ?? "");

  async function onGoogle() {
    if (!isSupabaseConfigured) {
      setError(
        "Supabase 환경 변수가 없어요. 로컬은 .env.local, Vercel은 Project Settings > Environment Variables를 확인하세요.",
      );
      return;
    }
    setBusy(true);
    setError("");
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error(err);
      setError("구글 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  return (
    <section className="panel login-panel">
      <p className="eyebrow">Sign in</p>
      <h1>구글 계정으로 시작하기</h1>
      <p className="lede">
        누가 일정을 적었는지 구분하고, 같은 달력을 친구와 나누려면 로그인이 필요해요.
      </p>

      <button
        type="button"
        className="btn google-btn"
        onClick={() => void onGoogle()}
        disabled={busy}
      >
        <GoogleMark />
        {busy ? "구글로 이동 중…" : "Google로 계속하기"}
      </button>

      {error && <p className="form-error">{error}</p>}
    </section>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.43.34-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
      />
    </svg>
  );
}
