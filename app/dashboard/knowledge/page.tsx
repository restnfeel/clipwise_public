import Link from "next/link";
import { BrandMark } from "@/components/cw/BrandMark";
import { MoonStar } from "lucide-react";
import { CwMobileNav } from "@/components/cw/CwMobileNav";
import { CwThemeToggle } from "@/components/cw/CwThemeToggle";
import { Footer } from "@/components/Footer";
import { KnowledgeHubSection } from "@/components/knowledge/KnowledgeHubSection";
import { requireAuth } from "@/lib/auth/route-guard";
import { CwPageHero } from "@/components/cw/CwPageHero";
import { getSiteBrand } from "@/lib/branding/site-settings";

export default async function KnowledgeManagementPage() {
  await requireAuth();
  const brand = await getSiteBrand();
  return (
    <main className="min-h-screen bg-[var(--cw-paper)] text-[var(--cw-ink)]">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm font-semibold tracking-wide">
          <BrandMark><MoonStar className="h-5 w-5 text-[var(--cw-accent)]" /></BrandMark> {brand.brandName}
        </Link>
        <div className="flex items-center gap-4">
          <CwThemeToggle />
          <CwMobileNav />
        </div>
      </header>
      <section className="mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pt-12">
        <CwPageHero eyebrow={`${brand.brandName} · Knowledge`} title="업무 지식을" accent="남기고 다시 찾습니다." description="내 업무 지식과 회사 지식을 검색합니다. 구성원 지식은 대표나 관리자가 승인한 뒤에 회사 지식이 됩니다." />
        <KnowledgeHubSection />
      </section>
      <Footer />
    </main>
  );
}
