import { canManageMembers, type SiteRole } from "./roles";

export type MenuItem = { href: string; label: string };
export type MenuSection = { title: string; items: MenuItem[] };

const MY_WORK: MenuSection = {
  title: "내 업무",
  items: [
    { href: "/dashboard", label: "대시보드" },
    { href: "/dashboard/knowledge", label: "지식함" },
    { href: "/blog", label: "블로그" },
    { href: "/dashboard/sources", label: "원본 모으기" },
    { href: "/dashboard/mcp", label: "MCP 토큰 관리" },
    { href: "/dashboard/profile", label: "내 정보" },
  ],
};

const MANAGE: MenuSection = {
  title: "관리",
  items: [
    { href: "/dashboard/work-cards", label: "업무카드" },
    { href: "/dashboard/members", label: "구성원" },
    { href: "/dashboard/settings", label: "사이트 설정" },
  ],
};

/** 화면에서 감추는 용도다. 실제 차단은 페이지 가드와 API 가 한다. */
export function menuSections(role: SiteRole | null): MenuSection[] {
  return role && canManageMembers(role) ? [MY_WORK, MANAGE] : [MY_WORK];
}
