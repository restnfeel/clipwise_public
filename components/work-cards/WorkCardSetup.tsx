"use client";

import { useState } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { copyWithNotice, notice } from "@/lib/notice";
import { agentSetupPrompt } from "@/lib/work-cards/home-update-card";
import { button, callApi, panel, when, type WorkCardData } from "./work-card-api";

export function WorkCardSetup({ siteUrl, data, onChanged }: { siteUrl: string; data: WorkCardData; onChanged: () => void }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [open, setOpen] = useState(!data.online);
  const prompt = agentSetupPrompt(siteUrl);

  const act = async (task: () => Promise<void>) => {
    setBusy(true);
    try { await task(); } catch (reason) { notice.error(reason instanceof Error ? reason.message : "처리하지 못했습니다."); }
    setBusy(false);
    onChanged();
  };

  return (
    <details className={`${panel} text-sm leading-6`} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">내 PC 연결하기 · {data.online ? "연결됨" : "연결 안 됨"}</summary>
      <p className="mt-3 text-[var(--cw-body)]">내 PC가 5분마다 요청이 있는지 가볍게 확인합니다. 요청이 없으면 AI를 부르지 않아 비용이 들지 않습니다. PC에 따로 문을 열 필요도 없습니다.</p>
      <ol className="mt-3 list-decimal space-y-4 pl-5 text-[var(--cw-body)]">
        <li><Link href="/dashboard/mcp" className="underline">MCP 토큰 관리</Link>에서 내 PC의 OpenBot 에이전트를 연결합니다.</li>
        <li>
          아래 안내문을 복사해 그 에이전트에게 보냅니다.
          <pre className="mt-2 max-h-64 select-all overflow-auto whitespace-pre-wrap break-words border border-[var(--cw-border)] bg-[var(--cw-paper)] p-3 font-sans text-[var(--cw-ink)]">{prompt}</pre>
          <button type="button" className={`${button} mt-2`} onClick={() => void copyWithNotice(prompt, "안내문을 복사했습니다.")}>안내문 복사</button>
        </li>
        <li>
          연결 키를 만들고, 에이전트가 알려 준 명령을 터미널에서 실행해 붙여넣습니다. 키는 채팅에 보내지 마세요.
          <div className="mt-2">
            <button type="button" className={button} disabled={busy} onClick={() => void act(async () => {
              setToken((await callApi<{ token: string }>("/api/work-cards/workers", "POST")).token);
            })}>연결 키 만들기</button>
          </div>
          {token ? (
            <div className="mt-2 border border-[var(--cw-accent)] bg-[var(--cw-paper)] p-3">
              <p className="text-xs font-semibold text-[var(--cw-accent)]">이 키는 지금 한 번만 보입니다. 요청이 있는지 확인하는 데만 쓰입니다.</p>
              <p className="mt-1 select-all break-all font-mono text-xs text-[var(--cw-ink)]">{token}</p>
              <div className="mt-2 flex gap-2">
                <button type="button" className={button} onClick={() => void copyWithNotice(token, "연결 키를 복사했습니다.")}>키 복사</button>
                <button type="button" className={button} onClick={() => setToken("")}>숨기기</button>
              </div>
            </div>
          ) : null}
        </li>
        <li>에이전트에게 키를 넣었다고 알리면 루틴을 만들어 줍니다.</li>
      </ol>

      {data.workers.length ? (
        <ul className="mt-4 space-y-2">
          {data.workers.map((worker) => (
            <li key={worker.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--cw-border)] pt-2">
              <span className="min-w-0 break-words text-xs text-[var(--cw-muted)]">{worker.tokenPrefix}… · 마지막 확인 {when(worker.lastSeenAt)}</span>
              <button type="button" className={button} disabled={busy} onClick={() => setRevoking(worker.id)}>연결 끊기</button>
            </li>
          ))}
        </ul>
      ) : null}

      <ConfirmDialog
        isOpen={Boolean(revoking)}
        type="danger"
        title="이 PC 연결을 끊을까요?"
        message="이 키로는 더 이상 요청을 확인할 수 없습니다."
        confirmText="끊기"
        onCancel={() => setRevoking(null)}
        onConfirm={() => {
          const id = revoking;
          setRevoking(null);
          if (id) void act(async () => { await callApi(`/api/work-cards/workers?id=${id}`, "DELETE"); setToken(""); notice.success("연결을 끊었습니다."); });
        }}
      />
    </details>
  );
}
