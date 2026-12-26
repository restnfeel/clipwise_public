import { describe, expect, it } from "vitest";
import { canInviteRole, canSuspendMember, wouldRemoveLastRepresentative } from "./roles";

describe("구성원 관리 규칙", () => {
  it("직원이 초대를 보내면 막힌다", () => {
    expect(canInviteRole("staff", "staff")).toBe(false);
  });

  it("관리자가 다른 관리자를 중지하면 막힌다", () => {
    expect(canSuspendMember("admin", "admin")).toBe(false);
  });

  it("대표가 한 명뿐이면 그 대표를 직원으로 낮추지 못한다", () => {
    expect(wouldRemoveLastRepresentative({
      targetRole: "representative",
      nextRole: "staff",
      activeRepresentativeCount: 1,
    })).toBe(true);
  });
});
