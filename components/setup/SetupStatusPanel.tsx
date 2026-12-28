"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notice } from "@/lib/notice";
import type { MailDomainStatus } from "@/lib/mail/mail-setup";
import type { SetupStatus } from "@/lib/setup/setup-status";
import { SETUP_STEPS } from "@/lib/setup/setup-steps";
import { SetupChecks } from "./SetupChecks";
import { SetupCopyValue } from "./SetupCopyValue";

const button = "border border-[var(--cw-border)] px-4 py-2.5 text-sm font-semibold disabled:opacity-50";

async function post(body: object) {
  const response = await fetch("/api/setup-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "요청을 처리하지 못했습니다.");
  return data;
}

export function SetupStatusPanel({ status, myEmail }: { status: SetupStatus; myEmail: string }) {
  const [busy, setBusy] = useState(false);
  const [domain, setDomain] = useState<MailDomainStatus | null>(null);
  const [confirming, setConfirming] = useState(false);
  const problems = status.items.filter((item) => item.level === "error" || item.level === "warn").length;

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    try {
      await task();
    } catch (error) {
      notice.error(error instanceof Error ? error.message : "요청을 처리하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mt-10 max-w-xl space-y-4">
      <div>
        <h2 className="font-serif text-2xl">연결 상태</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--cw-muted)]">
          {problems ? `확인할 항목이 ${problems}개 있습니다.` : "설정값 형식이 모두 맞습니다."} 값은 서버의 환경 변수에서 바꿉니다.
        </p>
      </div>
      {SETUP_STEPS.map((step) => (
        <div key={step.id} className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5">
          <h3 className="text-sm font-semibold">{step.title}</h3>
          <SetupChecks items={status.items.filter((item) => item.group === step.id)} />
          {step.id === "site" && status.siteUrl ? <SetupCopyValue label="사이트 주소" value={status.siteUrl} /> : null}
          {step.id === "google" && status.googleCallbackUrl ? <SetupCopyValue label="Google에 등록할 리디렉션 주소" value={status.googleCallbackUrl} /> : null}
          {step.id === "mail" ? (
            <div className="mt-4 space-y-3">
              {status.mailFrom ? <p className="break-all text-sm text-[var(--cw-body)]">보내는 주소: {status.mailFrom}</p> : null}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={button} disabled={busy || !status.mailConfigured} onClick={() => void run(async () => setDomain(await post({ action: "check_mail_domain" })))}>
                  발신 도메인 확인
                </button>
                <button type="button" className={button} disabled={busy || !status.mailConfigured} onClick={() => setConfirming(true)}>
                  시험 메일 보내기
                </button>
              </div>
              {!status.mailConfigured ? <p className="text-xs leading-5 text-[var(--cw-muted)]">메일 설정값을 채우면 버튼을 쓸 수 있습니다.</p> : null}
              {domain ? <p role="status" className="text-sm leading-6 text-[var(--cw-body)]">{domain.message}</p> : null}
            </div>
          ) : null}
          <details className="mt-3 text-sm leading-7 text-[var(--cw-body)]">
            <summary className="cursor-pointer font-semibold text-[var(--cw-accent)]">설정 방법 보기</summary>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              {step.steps.map((line) => <li key={line}>{line}</li>)}
            </ol>
            {step.link ? <a href={step.link.href} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block font-semibold underline">{step.link.label}</a> : null}
          </details>
        </div>
      ))}
      <ConfirmDialog
        isOpen={confirming}
        type="info"
        title="시험 메일을 보낼까요?"
        message={`${myEmail} 으로 시험 메일 한 통을 보냅니다.`}
        confirmText="보내기"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          void run(async () => {
            await post({ action: "send_test_mail", confirmed: true });
            notice.success("시험 메일을 보냈습니다. 받은편지함을 확인해 주세요.");
          });
        }}
      />
    </section>
  );
}
