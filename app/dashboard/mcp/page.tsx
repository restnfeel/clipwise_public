import Link from "next/link";
import { BrandMark } from "@/components/cw/BrandMark";
import { KeyRound, MoonStar } from "lucide-react";
import { CwMobileNav } from "@/components/cw/CwMobileNav";
import { CwThemeToggle } from "@/components/cw/CwThemeToggle";
import { McpTokenSection } from "@/components/dashboard/McpTokenSection";
import { Footer } from "@/components/Footer";
import { requireAuth } from "@/lib/auth/route-guard";
import { CwPageHero } from "@/components/cw/CwPageHero";
import { getSiteBrand } from "@/lib/branding/site-settings";

export default async function McpTokenPage() {
  // 일반 사용자는 API에서 본인 토큰으로만 범위가 좁혀진다.
  await requireAuth();
  const brand = await getSiteBrand();
  return <main className="min-h-screen bg-[var(--cw-paper)] text-[var(--cw-ink)]"><header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 md:px-8"><Link href="/dashboard" className="flex items-center gap-2 text-sm font-semibold tracking-wide"><BrandMark><MoonStar className="h-5 w-5 text-[var(--cw-accent)]" /></BrandMark> {brand.brandName}</Link><div className="flex items-center gap-4"><CwThemeToggle /><CwMobileNav /></div></header><section className="mx-auto max-w-6xl px-5 pb-16 pt-8 md:px-8 md:pt-12"><CwPageHero eyebrow={`${brand.brandName} · MCP`} icon={KeyRound} title="에이전트 연결을" accent="만들고 끊습니다." description="로그인하거나 접속 키로 연결합니다. 저장한 내용은 대표와 관리자가 볼 수 있습니다." /><McpTokenSection /></section><Footer /></main>;
}
