"use client";

import { BrandMark } from "@/components/cw/BrandMark";
import { Suspense, useEffect } from "react";
import { signIn, useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { PublicNav } from "@/components/site/PublicNav";
import { LogIn, Sparkles } from "lucide-react";
import { GOOGLE_LOGIN_ENABLED } from "@/lib/auth-features";
import { useCwBranding } from "@/components/cw/CwBrandingProvider";

const REASON_TEXT: Record<string, string> = {
  "not-invited": "초대를 받은 계정만 들어올 수 있습니다.",
  "invite-expired": "초대 기한이 지났습니다. 대표나 관리자에게 다시 초대를 요청해 주세요.",
  suspended: "이 계정은 중지되어 들어올 수 없습니다.",
  deleted: "탈퇴한 계정은 다시 로그인할 수 없습니다.",
  blocked: "이 계정으로는 관리 화면을 열 수 없습니다.",
  "wrong-provider": "Google 계정으로만 로그인할 수 있습니다.",
  "no-email": "Google 계정에 이메일이 있어야 로그인할 수 있습니다.",
  OAuthSignin: "Google 로그인을 시작하지 못했습니다. 설치한 사람이라면 Google 설정값을 확인해 주세요.",
  OAuthCallback: "Google 로그인을 마치지 못했습니다. 다시 시도해 주세요. 계속되면 설치한 사람이 Google 설정값을 확인해야 합니다.",
  Callback: "Google 로그인을 마치지 못했습니다. 다시 시도해 주세요. 계속되면 설치한 사람이 Google 설정값을 확인해야 합니다.",
  Configuration: "로그인 설정에 문제가 있습니다. 설치한 사람이 설정값을 확인해야 합니다.",
};

const SETUP_ERRORS = ["OAuthSignin", "OAuthCallback", "Callback", "Configuration"];

type LoginProps = { devLoginEnabled: boolean; googleReady: boolean };

function LoginContent({ devLoginEnabled, googleReady }: LoginProps) {
  const { status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const branding = useCwBranding();
  const requestedCallbackUrl = searchParams.get("callbackUrl");
  const callbackUrl = requestedCallbackUrl && requestedCallbackUrl !== "/" ? requestedCallbackUrl : "/dashboard";
  const reason = searchParams.get("reason") || searchParams.get("error");
  const reasonText = reason ? REASON_TEXT[reason] || "로그인하지 못했습니다. 초대를 받은 Google 계정인지 확인해 주세요." : null;
  useEffect(() => { if (status === "authenticated") router.replace(callbackUrl); }, [status, router, callbackUrl]);
  return (
    <main className="min-h-screen bg-[var(--cw-paper)] px-5 py-8 text-[var(--cw-ink)] md:px-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2 text-base font-bold">
          <BrandMark><span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--cw-accent)] text-white"><Sparkles className="h-4 w-4" /></span></BrandMark>
          {branding.brandName}
        </Link>
        <PublicNav />
      </div>
      <div className="mx-auto grid min-h-[calc(100vh-100px)] max-w-6xl items-center gap-12 py-12 lg:grid-cols-[1fr_420px]">
        <section className="hidden lg:block">
          <p className="text-xs font-bold tracking-[0.22em] text-[var(--cw-accent)]">{branding.brandName}</p>
          <h1 className="mt-6 max-w-xl text-6xl font-bold leading-[1.06] tracking-[-.04em]">로그인하고,<br /><span className="text-[var(--cw-accent)]">내 지식 공간</span>을 열어보세요.</h1>
          <p className="mt-7 max-w-lg text-lg leading-8 text-[var(--cw-body)]">처음 설치한 사람은 첫 대표가 되고, 그다음부터는 초대를 받은 사람만 들어옵니다.</p>
        </section>
        <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-7 shadow-sm md:p-9">
          <p className="text-xs font-bold tracking-[0.2em] text-[var(--cw-accent)]">로그인</p>
          <h2 className="mt-4 font-serif text-3xl">Google로 시작하기</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--cw-body)]">로그인은 Google 계정만 사용합니다. 역할에 맞는 관리 화면이 열립니다.</p>
          {reasonText ? <p className="mt-4 border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">{reasonText}</p> : null}
          {!googleReady || (reason && SETUP_ERRORS.includes(reason)) ? (
            <p className="mt-4 border border-amber-300 bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-900">
              {googleReady ? "" : "Google 로그인 설정이 아직 없습니다. "}
              <Link href="/setup" className="font-semibold underline">설치 준비 화면</Link>에서 확인할 수 있습니다.
            </p>
          ) : null}
          <div className="mt-8 space-y-3">
            {devLoginEnabled ? (
              <button type="button" onClick={() => signIn("dev", { callbackUrl })} disabled={status === "loading"} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-lg bg-[var(--cw-accent)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"><LogIn className="h-5 w-5" />테스트 계정으로 로그인</button>
            ) : null}
            {GOOGLE_LOGIN_ENABLED && googleReady && (
              <button type="button" onClick={() => signIn("google", { callbackUrl })} disabled={status === "loading"} className="flex min-h-12 w-full items-center justify-center gap-3 rounded-lg border border-[var(--cw-border)] bg-white px-5 py-3 text-sm font-semibold text-[var(--cw-ink)] transition hover:border-[var(--cw-ink)] disabled:opacity-50"><GoogleIcon />Google로 로그인</button>
            )}
          </div>
          {!GOOGLE_LOGIN_ENABLED ? <p className="mt-4 text-center text-xs text-[var(--cw-muted)]">지금 사용할 수 있는 로그인 방법이 없습니다.</p> : null}
          <p className="mt-7 text-center text-xs leading-5 text-[var(--cw-muted)]">로그인 시 <Link href="/terms" className="underline underline-offset-2">서비스 이용약관</Link> 및 <Link href="/privacy" className="underline underline-offset-2">개인정보처리방침</Link>에 동의하게 됩니다.</p>
        </section>
      </div>
    </main>
  );
}

function GoogleIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  );
}

export function LoginForm(props: LoginProps) {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[var(--cw-paper)]"><div className="h-7 w-7 animate-spin rounded-full border-2 border-[var(--cw-border)] border-t-[var(--cw-accent)]" /></div>}>
      <LoginContent {...props} />
    </Suspense>
  );
}
