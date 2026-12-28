import { describe, expect, it } from "vitest";
import { checkEnv, googleCallbackUrl, hasEnvErrors, senderDomain } from "./env-check.mjs";
import { fillEmptyEnv, readEnvValue } from "./env-file.mjs";
import { buildSetupStatus, databaseEnvBroken } from "./setup-status";

const good = {
  NEXTAUTH_URL: "https://home.example.com",
  MCP_PUBLIC_BASE_URL: "https://home.example.com",
  NEXT_PUBLIC_APP_URL: "https://home.example.com",
  NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test",
  NEXTAUTH_SECRET: "a".repeat(40),
  ENCRYPTION_KEY: "b".repeat(64),
  GOOGLE_CLIENT_ID: "123-abc.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "google-test-secret",
};

const level = (env: Record<string, string>, name: string) => checkEnv(env).find((item) => item.name === name)?.level;

describe("설치 설정값 점검", () => {
  it("필수 값이 모두 맞으면 오류가 없다", () => {
    expect(hasEnvErrors(checkEnv(good))).toBe(false);
  });

  it("비어 있는 필수 값을 오류로 알린다", () => {
    expect(level({}, "GOOGLE_CLIENT_ID")).toBe("error");
  });

  it("Supabase 공개 키를 넣으면 오류로 알린다", () => {
    expect(level({ ...good, SUPABASE_SERVICE_ROLE_KEY: "sb_publishable_x" }, "SUPABASE_SERVICE_ROLE_KEY")).toBe("error");
  });

  it("예전 anon 키를 넣으면 오류로 알린다", () => {
    const payload = Buffer.from(JSON.stringify({ role: "anon" })).toString("base64url");
    expect(level({ ...good, SUPABASE_SERVICE_ROLE_KEY: `eyJhbGciOi.${payload}.sig` }, "SUPABASE_SERVICE_ROLE_KEY")).toBe("error");
  });

  it("https 가 아닌 공개 주소를 오류로 알린다", () => {
    expect(level({ ...good, NEXTAUTH_URL: "http://home.example.com" }, "NEXTAUTH_URL")).toBe("error");
  });

  it("내 컴퓨터 주소는 확인 안내만 한다", () => {
    expect(level({ ...good, NEXTAUTH_URL: "http://localhost:3000" }, "NEXTAUTH_URL")).toBe("warn");
  });

  it("메일 키가 둘 다 없으면 선택으로 둔다", () => {
    expect(level(good, "RESEND_API_KEY")).toBe("optional");
  });

  it("메일 키만 있으면 보내는 주소를 확인하라고 알린다", () => {
    expect(level({ ...good, RESEND_API_KEY: "re_test" }, "RESEND_FROM_EMAIL")).toBe("warn");
  });

  it("개인 메일 주소를 보내는 주소로 쓰면 확인하라고 알린다", () => {
    expect(level({ ...good, RESEND_API_KEY: "re_test", RESEND_FROM_EMAIL: "me@gmail.com" }, "RESEND_FROM_EMAIL")).toBe("warn");
  });

  it("이름이 붙은 보내는 주소에서 도메인을 꺼낸다", () => {
    expect(senderDomain("우리 홈 <noreply@Mail.Example.com>")).toBe("mail.example.com");
  });

  it("Google 리디렉션 주소를 만든다", () => {
    expect(googleCallbackUrl({ NEXTAUTH_URL: "https://home.example.com/" })).toBe("https://home.example.com/api/auth/callback/google");
  });

  it("점검 결과에 비밀값을 담지 않는다", () => {
    const text = JSON.stringify(buildSetupStatus({ ...good, RESEND_API_KEY: "re_hidden", RESEND_FROM_EMAIL: "a@example.com" }));
    for (const secret of [good.SUPABASE_SERVICE_ROLE_KEY, good.NEXTAUTH_SECRET, good.ENCRYPTION_KEY, good.GOOGLE_CLIENT_SECRET, "re_hidden"]) {
      expect(text).not.toContain(secret);
    }
  });

  it("데이터베이스 주소가 틀리면 연결 설정이 잘못됐다고 본다", () => {
    expect(databaseEnvBroken({ ...good, NEXT_PUBLIC_SUPABASE_URL: "abc" })).toBe(true);
  });
});

describe("설정 파일 채우기", () => {
  it("빈 칸만 채우고 적힌 값은 그대로 둔다", () => {
    const result = fillEmptyEnv("A=\nB=keep\n", { A: () => "new", B: () => "changed" });
    expect(result).toEqual({ text: "A=new\nB=keep\n", filled: ["A"] });
  });

  it("없는 항목은 끝에 덧붙인다", () => {
    expect(readEnvValue(fillEmptyEnv("A=1", { B: () => "2" }).text, "B")).toBe("2");
  });

  it("빈 따옴표는 빈 값으로 본다", () => {
    expect(readEnvValue('A=""\n', "A")).toBe("");
  });
});
