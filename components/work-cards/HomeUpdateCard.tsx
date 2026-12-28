"use client";

import { useCallback, useEffect, useState } from "react";
import { CwRefreshButton } from "@/components/cw/CwRefreshButton";
import { HomeProposals } from "@/components/home/HomeProposals";
import { notice } from "@/lib/notice";
import { HOME_UPDATE_CARD, LEASE_MINUTES } from "@/lib/work-cards/home-update-card";
import type { RequestView } from "@/lib/work-cards/work-card-service";
import { button, callApi, panel, primary, when, type WorkCardData } from "./work-card-api";
import { WorkCardSetup } from "./WorkCardSetup";

const STATE: Record<RequestView["state"], string> = {
  queued: "대기 중",
  processing: "처리 중",
  proposed: "수정안 도착",
  applied: "반영함",
  held: "보류",
  failed: "실패",
  cancelled: "취소함",
};

function detail(request: RequestView, waitingReason: string) {
  switch (request.state) {
    case "queued": return [request.failureReason, waitingReason].filter(Boolean).join(" ");
    case "processing": return `내 PC의 AI가 수정안을 만들고 있습니다. ${LEASE_MINUTES}분 안에 끝나지 않으면 다시 시도합니다.`;
    case "proposed": return "아래에서 지금 내용과 비교해 보고 반영하거나 보류해 주세요.";
    case "failed": return request.failureReason || "이유를 알 수 없습니다.";
    case "applied": return "홈에 반영했습니다.";
    case "held": return "반영하지 않고 보류했습니다.";
    default: return "요청을 취소했습니다.";
  }
}

function Timeline({ request }: { request: RequestView }) {
  const rows = [
    ["요청", request.createdAt],
    ["수정안 도착", request.proposedAt],
    [request.state === "held" ? "보류" : "반영", request.reviewedAt],
  ] as const;
  return (
    <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--cw-muted)]">
      {rows.map(([label, at]) => <div key={label} className="flex gap-1"><dt className="font-semibold">{label}</dt><dd>{when(at)}</dd></div>)}
    </dl>
  );
}

export function HomeUpdateCard({ siteUrl }: { siteUrl: string | null }) {
  const [data, setData] = useState<WorkCardData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => callApi<WorkCardData>("/api/work-cards").then((body) => { setData(body); setError(""); }, (reason: Error) => setError(reason.message)), []);
  useEffect(() => { void load(); }, [load]);

  const latest = data?.requests[0];
  const active = latest?.state === "queued" || latest?.state === "processing";
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => void load(), 15_000);
    return () => clearInterval(timer);
  }, [active, load]);

  const act = async (path: string, method: string, done: string) => {
    setBusy(true);
    try {
      await callApi(path, method);
      notice.success(done);
    } catch (reason) {
      notice.error(reason instanceof Error ? reason.message : "처리하지 못했습니다.");
    }
    await load();
    setBusy(false);
  };

  const proposalKey = data?.requests.map((r) => r.proposalId ?? "").join(",") ?? "";

  return (
    <div className="mt-10 max-w-xl space-y-6">
      <article className={panel}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[0.2em] text-[var(--cw-accent)]">업무카드</p>
            <h2 className="mt-1 font-serif text-2xl">{HOME_UPDATE_CARD.title}</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--cw-muted)]">{HOME_UPDATE_CARD.summary}</p>
          </div>
          <CwRefreshButton onRefresh={() => void load()} label="업무카드 새로고침" />
        </div>

        <dl className="mt-4 divide-y divide-[var(--cw-border)] border-y border-[var(--cw-border)] text-sm leading-6">
          {HOME_UPDATE_CARD.facts.map((fact) => (
            <div key={fact.label} className="grid gap-1 py-2 sm:grid-cols-[6rem_1fr]">
              <dt className="font-semibold">{fact.label}</dt>
              <dd className="text-[var(--cw-body)]">{fact.value}</dd>
            </div>
          ))}
        </dl>

        {error ? <p role="alert" className="mt-4 text-sm text-[var(--cw-accent)]">{error}</p> : null}
        {!data && !error ? <p className="mt-4 text-sm text-[var(--cw-muted)]">업무카드를 불러오는 중입니다.</p> : null}

        {data ? (
          <>
            <div role="status" className="mt-4 border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4">
              {latest ? (
                <>
                  <p className="text-sm font-bold text-[var(--cw-accent)]">{STATE[latest.state]}</p>
                  <p className="mt-1 break-words text-sm leading-6">{detail(latest, data.waitingReason)}</p>
                  <Timeline request={latest} />
                </>
              ) : <p className="text-sm text-[var(--cw-muted)]">아직 요청한 적이 없습니다.</p>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={primary} disabled={busy || active} onClick={() => void act("/api/work-cards", "POST", "홈 업데이트를 요청했습니다.")}>
                {active ? "요청 진행 중" : "홈 업데이트 요청"}
              </button>
              {active && latest ? <button type="button" className={button} disabled={busy} onClick={() => void act(`/api/work-cards/${latest.id}`, "DELETE", "요청을 취소했습니다.")}>요청 취소</button> : null}
            </div>
            <p className="mt-3 text-xs text-[var(--cw-muted)]">내 PC: {data.online ? "연결됨" : "연결 안 됨"} · 마지막 확인 {when(data.lastSeenAt)}</p>
          </>
        ) : null}
      </article>

      {data?.requests.some((r) => r.proposalId) ? <HomeProposals blocked={false} saved={proposalKey} onChanged={() => undefined} onReviewed={() => void load()} hideGuide /> : null}

      {data && data.requests.length > 1 ? (
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-semibold">지난 요청</summary>
          <ul className="mt-3 space-y-3">
            {data.requests.slice(1).map((request) => (
              <li key={request.id} className="border-t border-[var(--cw-border)] pt-3">
                <p className="text-sm font-semibold">{STATE[request.state]}</p>
                {request.state === "failed" && request.failureReason ? <p className="mt-1 break-words text-xs text-[var(--cw-body)]">{request.failureReason}</p> : null}
                <Timeline request={request} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {data ? <WorkCardSetup siteUrl={siteUrl ?? window.location.origin} data={data} onChanged={() => void load()} /> : null}
    </div>
  );
}
