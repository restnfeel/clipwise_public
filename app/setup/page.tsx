import Link from "next/link";
import { SetupChecks } from "@/components/setup/SetupChecks";
import { SetupCopyValue } from "@/components/setup/SetupCopyValue";
import { SetupGuideLinks } from "@/components/setup/SetupGuideLinks";
import { SetupSqlCopy } from "@/components/setup/SetupSqlCopy";
import { listCompanyGuides } from "@/lib/setup/company-guides";
import { getDatabaseSetupStatus } from "@/lib/setup/database-status";
import { readSetupSql } from "@/lib/setup/init-sql";
import { readInstallReadiness } from "@/lib/setup/install-readiness";
import { buildSetupStatus, databaseEnvBroken } from "@/lib/setup/setup-status";
import { SETUP_STEPS } from "@/lib/setup/setup-steps";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { supabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

async function hasFirstRepresentative() {
  try {
    const { data } = await supabaseAdmin.from("users").select("id").eq("status", "active").eq("site_role", "representative").limit(1).maybeSingle();
    return Boolean(data?.id);
  } catch {
    return false;
  }
}

export default async function SetupPage() {
  const sql = await readSetupSql();
  const status = databaseEnvBroken()
    ? { ready: false, missing: [] as string[], unavailable: true }
    : await getDatabaseSetupStatus().catch(() => ({ ready: false, missing: [] as string[], unavailable: true }));
  const guides = listCompanyGuides();
  const brand = await getSiteBrand();
  const readiness = readInstallReadiness();
  const firstRepresentative = status.ready ? await hasFirstRepresentative() : false;
  // 설치가 끝난 뒤에는 자세한 상태를 관리 화면에서만 보여 준다.
  const setup = firstRepresentative ? null : buildSetupStatus();
  const googleReady = setup ? setup.items.every((item) => item.group !== "google" || item.level === "ok") : readiness.googleReady;
  const mailReady = setup ? setup.mailConfigured : readiness.resendReady;
  const steps = [
    { title: "데이터베이스", state: status.ready ? "준비됨" : "아직 남음" },
    { title: "초대 메일", state: mailReady ? "준비됨" : "선택" },
    { title: "Google 로그인", state: googleReady ? "준비됨" : "아직 남음" },
    { title: "첫 대표", state: firstRepresentative ? "준비됨" : "아직 남음" },
  ];
  return (
    <main className="min-h-screen bg-[var(--cw-paper)] px-5 py-10 text-[var(--cw-ink)] md:px-10 md:py-16">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="text-lg font-bold tracking-[0.12em]">{brand.brandName}</Link>
          <Link href="/login" className="text-sm font-semibold text-[var(--cw-accent)]">로그인으로 가기</Link>
        </div>
        <section className="mt-12 border border-[var(--cw-border)] bg-[var(--cw-panel)] p-6 md:p-10">
          <p className="text-xs font-bold tracking-[0.22em] text-[var(--cw-accent)]">FIRST SETUP</p>
          <h1 className="mt-4 font-serif text-4xl">마이홈 설치 준비</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-[var(--cw-body)]">
            데이터베이스, 도메인, 메일, Google 로그인은 내 계정으로 준비합니다. 키는 이 화면이 아니라 설치한 폴더의 <code>.env</code> 파일이나 서버의 환경 변수에 적습니다. 값을 바꾼 뒤에는 서버를 다시 켜고 이 화면을 새로 고칩니다.
          </p>
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4 text-sm leading-7">
                <b className="block text-[var(--cw-ink)]">{index + 1}. {step.title}</b>
                <span className="text-xs font-semibold text-[var(--cw-accent)]">{step.state}</span>
              </li>
            ))}
          </ol>

          {status.unavailable ? (
            <p role="alert" className="mt-5 border border-red-300 bg-red-50 px-4 py-3 text-sm leading-6 text-red-900">
              데이터베이스에 연결하지 못했습니다. <code>NEXT_PUBLIC_SUPABASE_URL</code> 과 <code>SUPABASE_SERVICE_ROLE_KEY</code> 를 확인하고, Supabase 프로젝트가 켜져 있는지 봐 주세요. 터미널에서 <code>yarn setup:check</code> 로도 점검할 수 있습니다.
            </p>
          ) : status.missing.length > 0 ? (
            <p className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">아직 준비되지 않은 표 {status.missing.length}개가 있습니다. 아래 SQL을 Supabase SQL Editor에서 실행해 주세요.</p>
          ) : (
            <p className="mt-5 border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">데이터베이스 표가 모두 준비됐습니다.</p>
          )}

          {setup ? (
            <div className="mt-8 space-y-4">
              {SETUP_STEPS.map((step) => (
                <section key={step.id} className="border border-[var(--cw-border)] p-4 md:p-5">
                  <h2 className="text-base font-semibold">{step.title}</h2>
                  <p className="mt-1 text-sm leading-6 text-[var(--cw-body)]">{step.summary}</p>
                  <SetupChecks items={setup.items.filter((item) => item.group === step.id)} />
                  <details className="mt-3 text-sm leading-7 text-[var(--cw-body)]">
                    <summary className="cursor-pointer font-semibold text-[var(--cw-accent)]">설정 방법 보기</summary>
                    <ol className="mt-2 list-decimal space-y-1 pl-5">
                      {step.steps.map((line) => <li key={line}>{line}</li>)}
                    </ol>
                    {step.link ? <a href={step.link.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold underline">{step.link.label}</a> : null}
                  </details>
                  {step.id === "google" && setup.googleCallbackUrl ? <SetupCopyValue label="Google에 등록할 리디렉션 주소" value={setup.googleCallbackUrl} /> : null}
                </section>
              ))}
              <section className="border border-[var(--cw-accent)] p-4 text-sm leading-7 md:p-5">
                <h2 className="text-base font-semibold">마지막으로 첫 로그인</h2>
                <p className="mt-1 text-[var(--cw-body)]">처음 Google로 로그인한 사람이 대표가 됩니다. 사이트를 다른 사람에게 알리기 전에 먼저 로그인해 주세요.</p>
                <Link href="/login" className="mt-3 inline-block border border-[var(--cw-accent)] px-4 py-2 font-semibold text-[var(--cw-accent)]">로그인하기</Link>
              </section>
            </div>
          ) : (
            <p className="mt-5 text-sm leading-7 text-[var(--cw-body)]">
              첫 대표가 이미 있습니다. 자세한 연결 상태는 로그인한 뒤 <Link href="/dashboard/settings" className="font-semibold text-[var(--cw-accent)] underline">설정 화면</Link>에서 볼 수 있습니다.
            </p>
          )}

          <details className="mt-8" open={!status.ready && !status.unavailable}>
            <summary className="cursor-pointer text-sm font-semibold text-[var(--cw-accent)]">데이터베이스 준비 SQL</summary>
            <ol className="mt-4 grid gap-4 text-sm leading-7 text-[var(--cw-body)] md:grid-cols-3">
              <li className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4"><b className="text-[var(--cw-ink)]">1. 복사</b><br />아래 SQL 전체 복사 버튼을 누릅니다.</li>
              <li className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4"><b className="text-[var(--cw-ink)]">2. 실행</b><br />Supabase 프로젝트의 SQL Editor에 붙여 넣고 Run을 누릅니다.</li>
              <li className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4"><b className="text-[var(--cw-ink)]">3. 확인</b><br />이 화면을 새로 고쳐 표가 준비됐는지 봅니다.</li>
            </ol>
            <p className="mt-6 border-l-2 border-[var(--cw-accent)] pl-4 text-xs leading-6 text-[var(--cw-muted)]">
              실행 전에 맞는 Supabase 프로젝트인지 확인하세요.
            </p>
            <SetupSqlCopy sql={sql} />
          </details>
          <SetupGuideLinks guides={guides} />
        </section>
      </div>
    </main>
  );
}
