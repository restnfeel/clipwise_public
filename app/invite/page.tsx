import Link from "next/link";
import { peekInvite } from "@/lib/members/member-service";
import { ROLE_LABEL } from "@/lib/members/roles";
import { getSiteBrand } from "@/lib/branding/site-settings";

export const dynamic = "force-dynamic";

export default async function InvitePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const brand = await getSiteBrand();
  const invite = token ? await peekInvite(token).catch(() => null) : null;
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center bg-[var(--cw-paper)] px-5 py-16 text-[var(--cw-ink)]">
      <p className="text-sm font-semibold text-[var(--cw-accent)]">{brand.brandName}</p>
      <h1 className="mt-4 font-serif text-4xl">초대 확인</h1>
      {invite ? (
        <p className="mt-5 text-sm leading-7 text-[var(--cw-body)]">
          {invite.email} 주소로 {ROLE_LABEL[invite.siteRole]} 초대가 와 있습니다. 같은 Google 계정으로 로그인하면 구성원이 됩니다.
        </p>
      ) : (
        <p className="mt-5 text-sm leading-7 text-[var(--cw-body)]">이 초대는 없거나 기한이 지났습니다. 대표나 관리자에게 다시 초대를 요청해 주세요.</p>
      )}
      <Link href="/login?callbackUrl=%2Fdashboard" className="mt-8 inline-flex min-h-12 items-center justify-center rounded-lg bg-[var(--cw-accent)] px-5 text-sm font-semibold text-white">Google로 로그인</Link>
    </main>
  );
}
