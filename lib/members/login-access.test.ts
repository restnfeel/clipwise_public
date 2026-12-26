import { describe, expect, it } from "vitest";
import { decideLogin } from "./login-access";

const now = new Date("2026-12-26T00:00:00.000Z");

describe("로그인 허용", () => {
  it("카카오 로그인은 거절한다", () => {
    expect(decideLogin({ provider: "kakao", email: "a@example.com", existing: null, memberCount: 0, pendingInvite: null, now })).toEqual({
      allow: false,
      reason: "wrong-provider",
    });
  });

  it("구성원이 없으면 첫 로그인 사람이 대표가 된다", () => {
    expect(decideLogin({ provider: "google", email: "owner@example.com", existing: null, memberCount: 0, pendingInvite: null, now })).toEqual({
      allow: true,
      action: "create-representative",
    });
  });

  it("초대받지 않은 계정은 들어가지 못한다", () => {
    expect(decideLogin({ provider: "google", email: "guest@example.com", existing: null, memberCount: 1, pendingInvite: null, now })).toEqual({
      allow: false,
      reason: "not-invited",
    });
  });

  it("초대받은 이메일은 초대의 역할로 들어온다", () => {
    expect(decideLogin({
      provider: "google",
      email: "staff@example.com",
      existing: null,
      memberCount: 1,
      pendingInvite: { id: "inv-1", role: "staff", expiresAt: "2026-12-30T00:00:00.000Z", status: "pending" },
      now,
    })).toEqual({ allow: true, action: "accept-invite", inviteId: "inv-1", role: "staff" });
  });

  it("중지된 계정은 다시 로그인하지 못한다", () => {
    expect(decideLogin({
      provider: "google",
      email: "staff@example.com",
      existing: { status: "suspended" },
      memberCount: 2,
      pendingInvite: null,
      now,
    })).toEqual({ allow: false, reason: "suspended" });
  });

  it("기한이 지난 초대는 쓰지 못한다", () => {
    expect(decideLogin({
      provider: "google",
      email: "staff@example.com",
      existing: null,
      memberCount: 1,
      pendingInvite: { id: "inv-1", role: "staff", expiresAt: "2026-12-20T00:00:00.000Z", status: "pending" },
      now,
    })).toEqual({ allow: false, reason: "invite-expired" });
  });
});
