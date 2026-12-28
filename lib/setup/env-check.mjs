// 설치 점검 명령(scripts/setup.mjs)과 앱 화면이 함께 쓰는 설정값 점검.
// 결과에는 비밀값을 담지 않는다.

/** @typedef {{ name: string, group: "site" | "database" | "secret" | "google" | "mail", level: "ok" | "error" | "warn" | "optional", message: string }} EnvCheckItem */

const value = (env, name) => (typeof env[name] === "string" ? env[name].trim() : "");

export function parseHttpUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

export function isLocalHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname.endsWith(".localhost");
}

export function siteOrigin(env) {
  const url = parseHttpUrl(value(env, "NEXTAUTH_URL"));
  return url ? url.origin : null;
}

export function googleCallbackUrl(env) {
  const origin = siteOrigin(env);
  return origin ? `${origin}/api/auth/callback/google` : null;
}

/** "이름 <a@b.c>" 또는 "a@b.c" 에서 주소만 꺼낸다. */
export function senderAddress(raw) {
  const text = (raw || "").trim();
  const angled = text.match(/<([^<>]+)>\s*$/);
  const address = (angled ? angled[1] : text).trim();
  return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(address) ? address.toLowerCase() : null;
}

export function senderDomain(raw) {
  const address = senderAddress(raw);
  return address ? address.split("@")[1] : null;
}

function jwtRole(key) {
  const parts = key.split(".");
  if (parts.length !== 3 || !parts[0].startsWith("eyJ")) return null;
  try {
    const json = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    return typeof json.role === "string" ? json.role : null;
  } catch {
    return null;
  }
}

const PUBLIC_MAIL_DOMAINS = ["gmail.com", "naver.com", "daum.net", "hanmail.net", "kakao.com", "nate.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"];

/** @returns {EnvCheckItem[]} */
export function checkEnv(env) {
  /** @type {EnvCheckItem[]} */
  const items = [];
  const add = (name, group, level, message) => items.push({ name, group, level, message });

  const site = value(env, "NEXTAUTH_URL");
  const siteUrl = parseHttpUrl(site);
  if (!site) add("NEXTAUTH_URL", "site", "error", "사이트 주소가 비어 있습니다. 내 컴퓨터에서 시험할 때는 http://localhost:3000 을 적습니다.");
  else if (!siteUrl) add("NEXTAUTH_URL", "site", "error", "주소 형식이 아닙니다. https:// 또는 http:// 로 시작하게 적습니다.");
  else if (siteUrl.pathname !== "/" || siteUrl.search || siteUrl.hash) add("NEXTAUTH_URL", "site", "error", "도메인까지만 적습니다. 뒤에 /login 같은 경로를 붙이지 않습니다.");
  else if (!isLocalHost(siteUrl.hostname) && siteUrl.protocol !== "https:") add("NEXTAUTH_URL", "site", "error", "공개 주소는 https:// 로 시작해야 Google 로그인을 쓸 수 있습니다.");
  else if (!isLocalHost(siteUrl.hostname) && /^\d+\.\d+\.\d+\.\d+$/.test(siteUrl.hostname)) add("NEXTAUTH_URL", "site", "error", "Google 로그인은 IP 주소 대신 도메인 이름이 필요합니다.");
  else if (isLocalHost(siteUrl.hostname)) add("NEXTAUTH_URL", "site", "warn", "지금은 내 컴퓨터에서만 열리는 주소입니다. 도메인을 연결하면 그 주소로 바꿉니다.");
  else add("NEXTAUTH_URL", "site", "ok", "사이트 주소 형식이 맞습니다.");

  const mcp = value(env, "MCP_PUBLIC_BASE_URL");
  const mcpUrl = parseHttpUrl(mcp);
  if (!mcp) add("MCP_PUBLIC_BASE_URL", "site", "error", "비어 있습니다. NEXTAUTH_URL 과 같은 주소를 적습니다.");
  else if (!mcpUrl) add("MCP_PUBLIC_BASE_URL", "site", "error", "주소 형식이 아닙니다. NEXTAUTH_URL 과 같은 주소를 적습니다.");
  else if (siteUrl && mcpUrl.origin !== siteUrl.origin) add("MCP_PUBLIC_BASE_URL", "site", "warn", "NEXTAUTH_URL 과 주소가 다릅니다. 보통 같은 주소를 적습니다.");
  else add("MCP_PUBLIC_BASE_URL", "site", "ok", "AI 연결 주소가 있습니다.");

  const app = value(env, "NEXT_PUBLIC_APP_URL");
  const appUrl = parseHttpUrl(app);
  if (!app) add("NEXT_PUBLIC_APP_URL", "site", "warn", "비어 있습니다. 검색 노출용 주소이므로 NEXTAUTH_URL 과 같은 주소를 적는 것이 좋습니다.");
  else if (!appUrl) add("NEXT_PUBLIC_APP_URL", "site", "error", "주소 형식이 아닙니다. NEXTAUTH_URL 과 같은 주소를 적습니다.");
  else if (siteUrl && appUrl.origin !== siteUrl.origin) add("NEXT_PUBLIC_APP_URL", "site", "warn", "NEXTAUTH_URL 과 주소가 다릅니다. 같은 주소로 맞춥니다.");
  else add("NEXT_PUBLIC_APP_URL", "site", "ok", "검색 노출용 주소가 있습니다.");

  const db = value(env, "NEXT_PUBLIC_SUPABASE_URL");
  const dbUrl = parseHttpUrl(db);
  if (!db) add("NEXT_PUBLIC_SUPABASE_URL", "database", "error", "Supabase 프로젝트 주소가 비어 있습니다.");
  else if (!dbUrl) add("NEXT_PUBLIC_SUPABASE_URL", "database", "error", "주소 형식이 아닙니다. https://프로젝트ID.supabase.co 처럼 적습니다.");
  else if (dbUrl.hostname === "supabase.com" || dbUrl.hostname.endsWith(".supabase.com")) add("NEXT_PUBLIC_SUPABASE_URL", "database", "error", "Supabase 관리 화면 주소가 아니라 프로젝트 URL(https://프로젝트ID.supabase.co)을 적습니다.");
  else if (dbUrl.pathname !== "/") add("NEXT_PUBLIC_SUPABASE_URL", "database", "error", "주소 뒤의 경로를 지우고 도메인까지만 적습니다.");
  else add("NEXT_PUBLIC_SUPABASE_URL", "database", "ok", "Supabase 주소 형식이 맞습니다.");

  const key = value(env, "SUPABASE_SERVICE_ROLE_KEY");
  if (!key) add("SUPABASE_SERVICE_ROLE_KEY", "database", "error", "Supabase 비밀 키가 비어 있습니다. Settings → API Keys 의 secret 키를 적습니다.");
  else if (key.startsWith("sb_publishable_") || jwtRole(key) === "anon") add("SUPABASE_SERVICE_ROLE_KEY", "database", "error", "공개용 키가 들어 있습니다. sb_secret_ 으로 시작하는 secret 키(또는 예전 service_role 키)를 적습니다.");
  else if (!key.startsWith("sb_secret_") && jwtRole(key) !== "service_role") add("SUPABASE_SERVICE_ROLE_KEY", "database", "warn", "익숙한 키 형식이 아닙니다. sb_secret_ 으로 시작하는 secret 키인지 확인합니다.");
  else add("SUPABASE_SERVICE_ROLE_KEY", "database", "ok", "Supabase 비밀 키가 있습니다.");

  for (const name of ["NEXTAUTH_SECRET", "ENCRYPTION_KEY"]) {
    const secret = value(env, name);
    if (!secret) add(name, "secret", "error", "비어 있습니다. yarn setup:init 을 실행하면 자동으로 채웁니다.");
    else if (secret.length < 32) add(name, "secret", "warn", "값이 짧습니다. 32자 이상의 무작위 값을 권합니다. 이미 쓰고 있다면 바꾸기 전에 설치 안내를 확인합니다.");
    else add(name, "secret", "ok", "비밀값이 있습니다.");
  }

  const googleId = value(env, "GOOGLE_CLIENT_ID");
  if (!googleId) add("GOOGLE_CLIENT_ID", "google", "error", "Google 로그인 클라이언트 ID가 비어 있습니다.");
  else if (!googleId.endsWith(".apps.googleusercontent.com")) add("GOOGLE_CLIENT_ID", "google", "error", "클라이언트 ID는 .apps.googleusercontent.com 으로 끝납니다. 보안 비밀과 바꿔 적지 않았는지 확인합니다.");
  else add("GOOGLE_CLIENT_ID", "google", "ok", "클라이언트 ID 형식이 맞습니다.");

  const googleSecret = value(env, "GOOGLE_CLIENT_SECRET");
  if (!googleSecret) add("GOOGLE_CLIENT_SECRET", "google", "error", "Google 로그인 보안 비밀이 비어 있습니다.");
  else if (googleSecret.endsWith(".apps.googleusercontent.com")) add("GOOGLE_CLIENT_SECRET", "google", "error", "보안 비밀 자리에 클라이언트 ID가 들어 있습니다.");
  else add("GOOGLE_CLIENT_SECRET", "google", "ok", "보안 비밀이 있습니다.");

  const resendKey = value(env, "RESEND_API_KEY");
  const from = value(env, "RESEND_FROM_EMAIL");
  if (!resendKey && !from) {
    add("RESEND_API_KEY", "mail", "optional", "초대 메일은 선택입니다. 비워 두면 초대한 사람에게 로그인 주소를 직접 알려 줍니다.");
  } else {
    if (!resendKey) add("RESEND_API_KEY", "mail", "warn", "보내는 주소만 있고 API 키가 없어 메일이 나가지 않습니다.");
    else if (!resendKey.startsWith("re_")) add("RESEND_API_KEY", "mail", "warn", "Resend API 키는 보통 re_ 로 시작합니다. 키를 다시 확인합니다.");
    else add("RESEND_API_KEY", "mail", "ok", "Resend API 키가 있습니다.");

    const domain = senderDomain(from);
    if (!from) add("RESEND_FROM_EMAIL", "mail", "warn", "API 키만 있고 보내는 주소가 없어 메일이 나가지 않습니다.");
    else if (!domain) add("RESEND_FROM_EMAIL", "mail", "warn", "이메일 주소 형식이 아닙니다. 예: noreply@mail.example.com");
    else if (domain === "resend.dev") add("RESEND_FROM_EMAIL", "mail", "warn", "resend.dev 시험 주소는 Resend 가입자 본인에게만 보낼 수 있습니다. 인증한 내 도메인 주소를 적습니다.");
    else if (PUBLIC_MAIL_DOMAINS.includes(domain)) add("RESEND_FROM_EMAIL", "mail", "warn", "개인 메일 서비스 주소는 쓸 수 없습니다. Resend에서 인증한 내 도메인 주소를 적습니다.");
    else add("RESEND_FROM_EMAIL", "mail", "ok", "보내는 주소 형식이 맞습니다.");
  }

  return items;
}

export function hasEnvErrors(items) {
  return items.some((item) => item.level === "error");
}
