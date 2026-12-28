import Link from "next/link";
import { BrandMark } from "@/components/cw/BrandMark";
import { MoonStar } from "lucide-react";
import { CwMobileNav } from "@/components/cw/CwMobileNav";
import { CwThemeToggle } from "@/components/cw/CwThemeToggle";
import { Footer } from "@/components/Footer";
import { requireManager } from "@/lib/auth/route-guard";
import { CwPageHero } from "@/components/cw/CwPageHero";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { MemberAdminSection } from "@/components/members/MemberAdminSection";

export default async function MembersPage() {
  await requireManager();
  const brand = await getSiteBrand();
  return (
    <main className="min-h-screen bg-[var(--cw-paper)] text-[var(--cw-ink)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/dashboard" className="flex items-center gap-2 text-sm font-semibold tracking-wide">
          <BrandMark><MoonStar className="h-5 w-5 text-[var(--cw-accent)]" /></BrandMark> {brand.brandName}
        </Link>
        <div className="flex items-center gap-4">
          <CwThemeToggle />
          <CwMobileNav />
        </div>
      </header>
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-8 md:px-8 md:pt-12">
        <CwPageHero eyebrow={`${brand.brandName} · Members`} title="함께 쓰는" accent="구성원." description="초대, 역할, 계정 중지와 구성원 이용 현황을 여기에서 관리합니다." />
        <MemberAdminSection />
      </section>
      <Footer />
    </main>
  );
}
