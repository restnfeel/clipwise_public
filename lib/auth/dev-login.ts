import { supabaseAdmin } from "@/lib/supabase";

// 로컬 개발 서버에서 DEV_LOGIN=1 일 때만 켜지는 테스트 로그인. 운영 빌드에서는 항상 꺼진다.
export function isDevLoginEnabled() {
  return process.env.NODE_ENV === "development" && process.env.DEV_LOGIN === "1";
}

// 테스트 로그인은 별도 계정을 만들지 않고 대표 계정으로 들어간다.
export async function findRepresentativeLoginId(): Promise<string | null> {
  if (!isDevLoginEnabled()) return null;
  const { data } = await supabaseAdmin.from("users").select("google_id").eq("site_role", "representative").eq("status", "active").limit(1).maybeSingle();
  return data?.google_id ?? null;
}
