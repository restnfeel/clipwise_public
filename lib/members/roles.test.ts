import { describe, expect, it } from "vitest";
import {
  canChangeRole,
  canDisconnectAgent,
  canInviteRole,
  canManageMembers,
  canSuspendMember,
  wouldRemoveLastRepresentative,
} from "./roles";

describe("구성원 역할 권한", () => {
  it("직원은 구성원을 관리하지 못한다", () => {
    expect(canManageMembers("staff")).toBe(false);
  });

  it("관리자는 직원만 초대한다", () => {
    expect(canInviteRole("admin", "staff")).toBe(true);
    expect(canInviteRole("admin", "admin")).toBe(false);
    expect(canInviteRole("admin", "representative")).toBe(false);
  });

  it("대표는 대표·관리자·직원을 초대한다", () => {
    expect(canInviteRole("representative", "representative")).toBe(true);
    expect(canInviteRole("representative", "admin")).toBe(true);
  });

  it("관리자는 직원 계정만 중지한다", () => {
    expect(canSuspendMember("admin", "staff")).toBe(true);
    expect(canSuspendMember("admin", "admin")).toBe(false);
    expect(canSuspendMember("admin", "representative")).toBe(false);
  });

  it("역할 변경은 대표만 한다", () => {
    expect(canChangeRole("representative")).toBe(true);
    expect(canChangeRole("admin")).toBe(false);
  });

  it("마지막 대표는 중지하거나 역할을 낮출 수 없다", () => {
    expect(wouldRemoveLastRepresentative({ targetRole: "representative", suspending: true, activeRepresentativeCount: 1 })).toBe(true);
    expect(wouldRemoveLastRepresentative({ targetRole: "representative", nextRole: "admin", activeRepresentativeCount: 1 })).toBe(true);
    expect(wouldRemoveLastRepresentative({ targetRole: "representative", nextRole: "staff", activeRepresentativeCount: 2 })).toBe(false);
  });

  it("대표는 누구의 연결이든 끊고 관리자는 직원 연결만 끊는다", () => {
    expect(canDisconnectAgent("representative", "admin", false)).toBe(true);
    expect(canDisconnectAgent("admin", "staff", false)).toBe(true);
    expect(canDisconnectAgent("admin", "admin", false)).toBe(false);
    expect(canDisconnectAgent("staff", "staff", true)).toBe(true);
    expect(canDisconnectAgent("staff", "staff", false)).toBe(false);
  });
});
