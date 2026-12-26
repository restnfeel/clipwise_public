import Link from "next/link";
import { SetupGuideLinks } from "@/components/setup/SetupGuideLinks";
import { SetupSqlCopy } from "@/components/setup/SetupSqlCopy";
import { listCompanyGuides } from "@/lib/setup/company-guides";
import { getDatabaseSetupStatus } from "@/lib/setup/database-status";
import { readSetupSql } from "@/lib/setup/init-sql";
import { readInstallReadiness } from "@/lib/setup/install-readiness";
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
  const status = await getDatabaseSetupStatus().catch(() => ({ ready: false, missing: [], unavailable: true }));
  const guides = listCompanyGuides();
  const brand = await getSiteBrand();
  const readiness = readInstallReadiness();
  const firstRepresentative = status.ready ? await hasFirstRepresentative() : false;
  const steps = [
    { title: "데이터베이스", done: status.ready, detail: "Supabase에 아래 SQL을 실행합니다." },
    { title: "Google 로그인", done: readiness.googleReady, detail: "고객 본인 Google 계정으로 로그인 키를 넣습니다." },
    { title: "초대 메일", done: readiness.resendReady, detail: "고객 본인 Resend 계정으로 초대 메일을 보냅니다." },
    { title: "첫 대표", done: firstRepresentative, detail: "설치한 사람이 Google로 로그인하면 첫 대표가 됩니다." },
  ];
  return (
    <main className="min-h-screen bg-[var(--cw-paper)] px-5 py-10 text-[var(--cw-ink)] md:px-10 md:py-16">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <Link href="/" className="text-lg font-bold tracking-[0.12em]">{brand.brandName}</Link>
          <Link href="/login" className="text-sm font-semibold text-[var(--cw-accent)]">로그인으로 돌아가기</Link>
        </div>
        <section className="mt-12 border border-[var(--cw-border)] bg-[var(--cw-panel)] p-6 md:p-10">
          <p className="text-xs font-bold tracking-[0.22em] text-[var(--cw-accent)]">FIRST SETUP</p>
          <h1 className="mt-4 font-serif text-4xl">마이홈 설치 준비</h1>
          <p className="mt-5 max-w-3xl text-sm leading-7 text-[var(--cw-body)]">
            호스팅, 데이터베이스, Google 로그인, 초대 메일은 모두 고객 본인 계정으로 준비합니다. 비밀번호와 키는 채팅에 적지 않고 설정 화면에만 넣습니다. 무료 범위를 먼저 쓰고, 유료 결제는 대표가 직접 고른 경우에만 합니다. 중간에 멈춰도 끝낸 단계는 남고, 이 화면에서 남은 단계를 이어서 확인할 수 있습니다.
          </p>
          <ol className="mt-8 grid gap-3 md:grid-cols-2">
            {steps.map((step, index) => (
              <li key={step.title} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4 text-sm leading-7">
                <b className="text-[var(--cw-ink)]">{index + 1}. {step.title}</b>
                <span className="ml-2 text-xs font-semibold text-[var(--cw-accent)]">{step.done ? "준비됨" : "아직 남음"}</span>
                <p className="text-[var(--cw-body)]">{step.detail}</p>
              </li>
            ))}
          </ol>
          {status.missing.length > 0 ? (
            <p className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">아직 준비되지 않은 테이블 {status.missing.length}개를 확인했습니다.</p>
          ) : status.ready ? (
            <p className="mt-5 border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">필수 테이블이 모두 확인되었습니다. 로그인을 진행해 주세요.</p>
          ) : null}
          <ol className="mt-8 grid gap-4 text-sm leading-7 text-[var(--cw-body)] md:grid-cols-3">
            <li className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4"><b className="text-[var(--cw-ink)]">1. 복사</b><br />아래 SQL 전체 복사 버튼을 누릅니다.</li>
            <li className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4"><b className="text-[var(--cw-ink)]">2. 실행</b><br />Supabase Dashboard의 SQL Editor에 붙여 넣고 실행합니다.</li>
            <li className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4"><b className="text-[var(--cw-ink)]">3. 확인</b><br />완료 후 로그인 화면으로 돌아가 Google 로그인을 다시 시도합니다.</li>
          </ol>
          <p className="mt-6 border-l-2 border-[var(--cw-accent)] pl-4 text-xs leading-6 text-[var(--cw-muted)]">
            SQL은 번호 순서의 마이그레이션을 이어 붙인 것입니다. 실행 전 Supabase 프로젝트와 대상 환경이 맞는지 확인하세요.
          </p>
          <SetupSqlCopy sql={sql} />
          <SetupGuideLinks guides={guides} />
        </section>
      </div>
    </main>
  );
}
