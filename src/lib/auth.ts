import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

function appRedirectUrl(): string {
  const url = new URL(window.location.origin);
  const room = new URLSearchParams(window.location.search).get("room");
  if (room) url.searchParams.set("room", room);
  return url.toString();
}

export function displayName(user: User | null | undefined): string {
  if (!user) return "";
  const meta = user.user_metadata ?? {};
  return (
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    user.email ||
    "사용자"
  );
}

export function avatarUrl(user: User | null | undefined): string | undefined {
  if (!user) return undefined;
  const meta = user.user_metadata ?? {};
  const value = meta.avatar_url ?? meta.picture;
  return typeof value === "string" && value ? value : undefined;
}

export async function signInWithGoogle(): Promise<void> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: appRedirectUrl(),
      scopes: "openid email profile",
      queryParams: {
        access_type: "offline",
        prompt: "select_account",
      },
    },
  });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

function decodeAuthParam(value: string | null): string | null {
  if (!value) return null;
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
}

export function readAuthErrorFromUrl(): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const code = hash.get("error_code") || query.get("error") || query.get("error_code");
  const description =
    decodeAuthParam(hash.get("error_description")) ||
    decodeAuthParam(query.get("error_description"));

  if (code === "access_denied") {
    return "구글 로그인이 취소되었어요. 다시 시도해 주세요.";
  }
  if (description?.includes("redirect") || code === "redirect_uri_mismatch") {
    return "로그인 후 돌아올 주소가 아직 등록되지 않았어요. Supabase Redirect URLs에 이 사이트 주소(로컬이면 http://localhost:5173)를 넣어 주세요.";
  }
  if (description?.toLowerCase().includes("403") || description?.includes("access_denied")) {
    return "이 구글 계정은 아직 테스트 사용자가 아니에요. Google Auth Platform > Audience에 이메일을 추가해 주세요.";
  }
  return description;
}

export function stripAuthParamsFromUrl(): void {
  const url = new URL(window.location.href);
  const hadAuth =
    url.searchParams.has("code") ||
    url.searchParams.has("error") ||
    url.searchParams.has("error_description") ||
    url.hash.includes("access_token") ||
    url.hash.includes("error");
  if (!hadAuth) return;
  url.searchParams.delete("code");
  url.searchParams.delete("error");
  url.searchParams.delete("error_code");
  url.searchParams.delete("error_description");
  url.hash = "";
  window.history.replaceState({}, "", url);
}
