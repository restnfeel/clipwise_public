"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";

/** 로그인하지 않아도 보이는 기본 메뉴. 색은 놓인 화면의 글자색을 따른다. */
export function PublicNav() {
  const pathname = usePathname();
  const { status } = useSession();
  const items = [
    { href: "/", label: "홈" },
    { href: "/blog", label: "블로그" },
    status === "authenticated" ? { href: "/dashboard", label: "대시보드" } : { href: "/login", label: "로그인" },
  ];

  return (
    <nav aria-label="기본 메뉴" className="flex shrink-0 items-center gap-4 text-sm sm:gap-6">
      {items.map(({ href, label }) => {
        const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
        return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`whitespace-nowrap ${active ? "font-semibold" : "opacity-70 hover:opacity-100"}`}>{label}</Link>;
      })}
    </nav>
  );
}
