import Link from "next/link";
import { MoonStar } from "lucide-react";
import { BrandMark } from "@/components/cw/BrandMark";
import { CwMobileNav } from "@/components/cw/CwMobileNav";
import { CwPageHero } from "@/components/cw/CwPageHero";
import { CwThemeToggle } from "@/components/cw/CwThemeToggle";
import { Footer } from "@/components/Footer";
import { HomeUpdateCard } from "@/components/work-cards/HomeUpdateCard";
import { requireManager } from "@/lib/auth/route-guard";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { isLocalHost, parseHttpUrl } from "@/lib/setup/env-check.mjs";

export default async function WorkCardsPage() {
  await requireManager();
  const brand = await getSiteBrand();
  const configured = parseHttpUrl(process.env.MCP_PUBLIC_BASE_URL?.trim() || "") ?? parseHttpUrl(process.env.NEXTAUTH_URL?.trim() || "");
  const siteUrl = configured && !isLocalHost(configured.hostname) ? configured.origin : null;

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
        <CwPageHero eyebrow={`${brand.brandName} · Work cards`} title="내 AI에게" accent="맡기는 일." description="버튼 하나로 요청하고, 결과는 직접 확인한 뒤 반영합니다." />
        <HomeUpdateCard siteUrl={siteUrl} />
      </section>
      <Footer />
    </main>
  );
}
