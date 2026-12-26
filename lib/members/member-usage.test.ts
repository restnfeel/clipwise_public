import { describe, expect, it } from "vitest";
import { canViewMemberUsage, latestActivityAt, usageVisibleMembers } from "./member-usage-rules";

describe("직원 이용 현황", () => {
  it("대표와 관리자만 이용 현황을 본다", () => {
    expect(canViewMemberUsage("staff")).toBe(false);
    expect(canViewMemberUsage("admin")).toBe(true);
    expect(canViewMemberUsage("representative")).toBe(true);
  });

  it("현황에는 직원만 넣고 다른 직원 내용은 넣지 않는다", () => {
    expect(usageVisibleMembers([
      { id: "rep", siteRole: "representative" as const },
      { id: "staff-a", siteRole: "staff" as const },
    ])).toEqual([{ id: "staff-a", siteRole: "staff" }]);
  });

  it("최근 활동은 지식·연결·요청 가운데 가장 늦은 시각이다", () => {
    expect(latestActivityAt(["2026-12-01T00:00:00.000Z", null, "2026-12-20T00:00:00.000Z"])).toBe("2026-12-20T00:00:00.000Z");
    expect(latestActivityAt([null, undefined])).toBeNull();
  });
});
