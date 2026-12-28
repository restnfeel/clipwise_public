import { createClient } from "@supabase/supabase-js";

function parseHttpUrl(raw: string) {
  try {
    const { protocol } = new URL(raw);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

const configuredUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
// 주소가 잘못돼도 /setup 화면에서 원인을 보여 줄 수 있게 대체 주소를 쓴다.
const supabaseUrl = parseHttpUrl(configuredUrl) ? configuredUrl : "http://localhost:54321";
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY?.trim() || serviceKey || "build-placeholder";

// 서버 개발 시 설정 누락·연결 이슈를 빨리 발견하도록 안내 로그
if (typeof window === "undefined" && process.env.NODE_ENV === "development") {
  if (!parseHttpUrl(configuredUrl)) {
    console.error("[Supabase] NEXT_PUBLIC_SUPABASE_URL이 비어 있거나 형식이 틀립니다. yarn setup:check 로 확인하세요.");
  } else if (!/^https:\/\/.+\.supabase\.co/.test(supabaseUrl)) {
    console.warn(
      "[Supabase] NEXT_PUBLIC_SUPABASE_URL 형식이 일반적인 *.supabase.co 와 다릅니다. 프록시/커스텀 도메인이면 무시하세요."
    );
  }
  if (!serviceKey) console.error("[Supabase] SUPABASE_SERVICE_ROLE_KEY가 비어 있습니다. yarn setup:check 로 확인하세요.");
}

// 일반 클라이언트용
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// 서버사이드용 (RLS 우회)
export const supabaseAdmin = createClient(supabaseUrl, serviceKey || "build-placeholder");
