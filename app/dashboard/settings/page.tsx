import Link from "next/link";
import { BrandMark } from "@/components/cw/BrandMark";
import { MoonStar } from "lucide-react";
import { CwMobileNav } from "@/components/cw/CwMobileNav";
import { CwHomeSettings } from "@/components/cw/CwHomeSettings";
import { CwSiteSettings } from "@/components/cw/CwSiteSettings";
import { CwThemeToggle } from "@/components/cw/CwThemeToggle";
import { Footer } from "@/components/Footer";
import { requireManager } from "@/lib/auth/route-guard";
import { CwPageHero } from "@/components/cw/CwPageHero";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { SetupStatusPanel } from "@/components/setup/SetupStatusPanel";
import { getUserIdFromSession } from "@/lib/auth-utils";
import { loadMember } from "@/lib/members/active-user";
import { buildSetupStatus } from "@/lib/setup/setup-status";

export default async function SiteSettingsPage() {
  await requireManager();
  const brand = await getSiteBrand();
  const userId = await getUserIdFromSession();
  const member = userId ? await loadMember(userId) : null;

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
        <CwPageHero eyebrow={`${brand.brandName} · Settings`} title="내 사이트의" accent="이름과 첫 화면." description="저장하면 모든 화면에 바로 반영됩니다." />
        <CwSiteSettings />
        <CwHomeSettings />
        <SetupStatusPanel status={buildSetupStatus()} myEmail={member?.email ?? ""} />
      </section>
      <Footer />
    </main>
  );
}
