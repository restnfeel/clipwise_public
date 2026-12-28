import { describe, expect, it } from "vitest";
import { menuSections } from "./menu";

const hrefs = (role: Parameters<typeof menuSections>[0]) => menuSections(role).flatMap((section) => section.items.map((item) => item.href));

describe("역할별 메뉴", () => {
  it("구성원에게는 관리 메뉴가 보이지 않는다", () => {
    expect(hrefs("staff")).toEqual(["/dashboard", "/dashboard/knowledge", "/blog", "/dashboard/sources", "/dashboard/mcp", "/dashboard/profile"]);
  });

  it("대표와 관리자에게는 관리 묶음이 따로 보인다", () => {
    for (const role of ["representative", "admin"] as const) {
      expect(menuSections(role)[1]).toEqual({ title: "관리", items: [{ href: "/dashboard/work-cards", label: "업무카드" }, { href: "/dashboard/members", label: "구성원" }, { href: "/dashboard/settings", label: "사이트 설정" }] });
    }
  });

  it("역할을 아직 모르면 관리 메뉴를 감춘다", () => {
    expect(hrefs(null)).toEqual(hrefs("staff"));
  });
});
