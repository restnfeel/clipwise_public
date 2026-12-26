import { describe, expect, it, vi } from "vitest";
import { resendConfigured, sendInviteMail } from "./invite-mail";

describe("초대 메일", () => {
  it("Resend 키가 없으면 보내지 않고 꺼진 상태를 돌려준다", async () => {
    const fetchImpl = vi.fn();
    await expect(sendInviteMail({
      to: "staff@example.com",
      inviteUrl: "https://example.com/invite?token=abc",
      brandName: "예시 홈",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      env: {},
    })).resolves.toEqual({ sent: false, code: "RESEND_DISABLED" });
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(resendConfigured({})).toBe(false);
  });

  it("가짜 전송이 성공하면 메일을 보낸 것으로 표시한다", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    await expect(sendInviteMail({
      to: "staff@example.com",
      inviteUrl: "https://example.com/invite?token=abc",
      brandName: "예시 홈",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      env: { RESEND_API_KEY: "test-key", RESEND_FROM_EMAIL: "noreply@example.com" },
    })).resolves.toEqual({ sent: true });
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("가짜 전송이 실패하면 오류 코드를 돌려준다", async () => {
    const fetchImpl = vi.fn(async () => new Response("no", { status: 500 }));
    await expect(sendInviteMail({
      to: "staff@example.com",
      inviteUrl: "https://example.com/invite?token=abc",
      brandName: "예시 홈",
      fetchImpl: fetchImpl as unknown as typeof fetch,
      env: { RESEND_API_KEY: "test-key", RESEND_FROM_EMAIL: "noreply@example.com" },
    })).resolves.toEqual({ sent: false, code: "RESEND_ERROR" });
  });
});
