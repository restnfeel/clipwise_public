import { describe, expect, it, vi } from "vitest";
import { checkMailDomain, sendTestMail } from "./mail-setup";

const env = { RESEND_API_KEY: "re_test", RESEND_FROM_EMAIL: "noreply@mail.example.com" };
const reply = (body: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

describe("메일 설정 확인", () => {
  it("키가 없으면 Resend를 부르지 않는다", async () => {
    const fetchImpl = vi.fn();
    expect((await checkMailDomain({ env: {}, fetchImpl })).state).toBe("not_configured");
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("인증된 발신 도메인을 알려 준다", async () => {
    const fetchImpl = reply({ data: [{ name: "mail.example.com", status: "verified" }] });
    expect((await checkMailDomain({ env, fetchImpl })).state).toBe("verified");
  });

  it("인증 전인 도메인을 알려 준다", async () => {
    const fetchImpl = reply({ data: [{ name: "mail.example.com", status: "pending" }] });
    expect((await checkMailDomain({ env, fetchImpl })).state).toBe("pending");
  });

  it("등록되지 않은 도메인을 알려 준다", async () => {
    expect((await checkMailDomain({ env, fetchImpl: reply({ data: [] }) })).state).toBe("missing");
  });

  it("발송 전용 키면 상태를 알 수 없다고 한다", async () => {
    const fetchImpl = reply({ name: "restricted_api_key" }, 401);
    expect((await checkMailDomain({ env, fetchImpl })).state).toBe("unknown");
  });

  it("잘못된 키를 알려 준다", async () => {
    const fetchImpl = reply({ name: "validation_error", message: "API key is invalid" }, 400);
    expect((await checkMailDomain({ env, fetchImpl })).state).toBe("invalid_key");
  });

  it("연결이 끊겨도 예외를 던지지 않는다", async () => {
    const fetchImpl = vi.fn(async () => { throw new Error("down"); }) as unknown as typeof fetch;
    expect((await checkMailDomain({ env, fetchImpl })).state).toBe("unknown");
  });

  it("설정이 없으면 시험 메일을 보내지 않는다", async () => {
    const fetchImpl = vi.fn();
    expect(await sendTestMail("me@example.com", "홈", { env: {}, fetchImpl })).toMatchObject({ ok: false, code: "MAIL_NOT_CONFIGURED" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("시험 메일을 지정한 받는 사람에게 보낸다", async () => {
    const fetchImpl = reply({ id: "1" });
    expect(await sendTestMail("me@example.com", "홈", { env, fetchImpl })).toEqual({ ok: true });
    const init = vi.mocked(fetchImpl).mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body)).to).toEqual(["me@example.com"]);
  });

  it("도메인 미인증 오류를 쉬운 말로 바꾼다", async () => {
    const fetchImpl = reply({ message: "The `mail.example.com` domain is not verified." }, 403);
    expect(await sendTestMail("me@example.com", "홈", { env, fetchImpl })).toMatchObject({ ok: false, error: expect.stringContaining("인증되지 않았습니다") });
  });
});
