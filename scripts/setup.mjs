import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { checkEnv, googleCallbackUrl, hasEnvErrors } from "../lib/setup/env-check.mjs";
import { fillEmptyEnv, readEnvValue } from "../lib/setup/env-file.mjs";

const require = createRequire(import.meta.url);
const root = process.cwd();
const command = process.argv[2];
const envPath = ".env";

const MARK = { ok: "[정상]", error: "[고칠 것]", warn: "[확인]", optional: "[선택]" };

function init() {
  const created = !existsSync(envPath);
  const other = [".env.local", ".env.development", ".env.development.local", ".env.production", ".env.production.local"].find((file) => existsSync(file));
  if (created && other) {
    console.log(`${other} 파일이 이미 있어 새 .env 를 만들지 않았습니다. yarn setup:check 로 확인하세요.`);
    return;
  }
  const source = readFileSync(created ? ".env.example" : envPath, "utf8");
  const { text, filled } = fillEmptyEnv(source, {
    NEXTAUTH_URL: () => "http://localhost:3000",
    MCP_PUBLIC_BASE_URL: (current) => readEnvValue(current, "NEXTAUTH_URL"),
    NEXT_PUBLIC_APP_URL: (current) => readEnvValue(current, "NEXTAUTH_URL"),
    NEXTAUTH_SECRET: () => randomBytes(32).toString("base64"),
    ENCRYPTION_KEY: () => randomBytes(32).toString("hex"),
  });
  if (created || filled.length) writeFileSync(envPath, text, { mode: 0o600 });
  console.log(created ? ".env 파일을 만들었습니다." : "이미 있는 .env 파일의 빈 칸만 확인했습니다.");
  if (filled.length) console.log(`채운 항목: ${filled.join(", ")}`);
  else console.log("채울 빈 칸이 없습니다.");
  console.log("\n다음: .env 파일을 열어 Supabase, Google 값을 적은 뒤 yarn setup:check 를 실행하세요.");
  console.log("안내: docs/install.md");
}

async function checkDatabase(env) {
  const { createClient } = require("@supabase/supabase-js");
  const client = createClient(env.NEXT_PUBLIC_SUPABASE_URL.trim(), env.SUPABASE_SERVICE_ROLE_KEY.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const tables = ["users", "cw_site_settings", "cw_member_invites", "cw_knowledge_share_requests"];
  for (const table of tables) {
    const { error } = await client.from(table).select("id").limit(1).abortSignal(AbortSignal.timeout(10000));
    if (!error) continue;
    if (error.code === "42P01" || error.code === "PGRST205") {
      return { ok: false, message: "데이터베이스에는 연결됐지만 표가 없습니다. yarn dev 로 켠 뒤 /setup 화면의 SQL을 Supabase SQL Editor에서 실행하세요." };
    }
    return { ok: false, message: "데이터베이스에 연결하지 못했습니다. NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 와 Supabase 프로젝트가 켜져 있는지 확인하세요." };
  }
  return { ok: true, message: "데이터베이스에 연결됐고 주요 표가 있습니다." };
}

async function check() {
  const { loadEnvConfig } = require("@next/env");
  const production = process.argv.includes("--production");
  const { combinedEnv, loadedEnvFiles } = loadEnvConfig(root, !production, { info() {}, error() {} });
  console.log(loadedEnvFiles.length ? `읽은 설정 파일: ${loadedEnvFiles.map((file) => file.path).join(", ")}` : "설정 파일이 없습니다. 먼저 yarn setup:init 을 실행하세요.");
  console.log("");

  const items = checkEnv(combinedEnv);
  for (const item of items) console.log(`${MARK[item.level]} ${item.name}: ${item.message}`);

  let failed = hasEnvErrors(items);
  const dbReady = !items.some((item) => item.group === "database" && item.level === "error");
  if (dbReady && !process.argv.includes("--offline")) {
    const db = await checkDatabase(combinedEnv).catch(() => ({ ok: false, message: "데이터베이스에 연결하지 못했습니다. 인터넷 연결과 Supabase 주소를 확인하세요." }));
    console.log(`\n${db.ok ? MARK.ok : MARK.error} 데이터베이스: ${db.message}`);
    if (!db.ok) failed = true;
  }

  const callback = googleCallbackUrl(combinedEnv);
  if (callback) console.log(`\nGoogle에 등록할 리디렉션 주소: ${callback}`);
  console.log(failed ? "\n[고칠 것] 항목을 고친 뒤 다시 실행하세요. 안내: docs/install.md" : "\n필수 설정이 준비됐습니다. 실제 로그인은 화면에서 한 번 해 보세요.");
  process.exitCode = failed ? 1 : 0;
}

if (command === "init") init();
else if (command === "check") await check();
else {
  console.log("사용법: yarn setup:init 또는 yarn setup:check");
  process.exitCode = 1;
}
