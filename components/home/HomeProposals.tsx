"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { copyWithNotice, notice } from "@/lib/notice";
import { describeValue, HOME_PROPOSAL_PROMPT, itemLabel, type ProposalItem } from "@/lib/home/proposal-rules";
import type { ProposalView, ReviewInput } from "@/lib/home/proposal-service";

const button = "border border-[var(--cw-border)] px-3 py-2 text-sm font-semibold disabled:opacity-50";
const primary = "bg-[var(--cw-accent)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
const STATE = { pending: "검토 대기", applied: "반영함", held: "보류" } as const;

type Pending = { id: string; input: ReviewInput; title: string };

type ProposalList = { published: boolean; proposals: ProposalView[] };

async function fetchProposals(): Promise<ProposalList> {
  const response = await fetch("/api/home-proposals", { cache: "no-store" }).catch(() => null);
  const body = response ? await response.json().catch(() => ({})) : {};
  if (!response?.ok) throw new Error(body.error || "홈 수정안을 읽지 못했습니다.");
  return body;
}

function Compare({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 border border-[var(--cw-border)] bg-[var(--cw-paper)] p-3">
      <p className="text-xs font-semibold text-[var(--cw-muted)]">{label}</p>
      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{value || "(비어 있음)"}</p>
    </div>
  );
}

function Evidence({ item }: { item: ProposalItem }) {
  const rows = item.field === "points" ? item.value.map((p) => p.title) : item.field === "faq" ? item.value.map((f) => f.q) : [];
  return (
    <ul className="mt-2 space-y-1 text-xs leading-5 text-[var(--cw-muted)]">
      {item.evidence.map((refs, index) => (
        <li key={index}>
          근거{rows[index] ? ` (${rows[index]})` : ""}:{" "}
          {refs.map((ref, i) => (
            <span key={ref.knowledgeId}>{i ? ", " : ""}<a href={`/blog/${ref.slug}`} target="_blank" rel="noopener noreferrer" className="underline">{ref.title}</a></span>
          ))}
        </li>
      ))}
    </ul>
  );
}

export function HomeProposals({ blocked, saved, onChanged, onReviewed, hideGuide = false }: { blocked: boolean; saved: unknown; onChanged: () => void; onReviewed?: () => void; hideGuide?: boolean }) {
  const [data, setData] = useState<ProposalList | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const load = useCallback(() => fetchProposals().then((body) => { setData(body); setError(""); }, (reason: Error) => setError(reason.message)), []);

  useEffect(() => { void load(); }, [load, saved]);

  const review = async (id: string, input: ReviewInput) => {
    setBusy(true);
    try {
      const response = await fetch(`/api/home-proposals/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "처리하지 못했습니다.");
      notice.success(input.action === "apply" ? "홈에 반영했습니다." : input.action === "undo" ? "반영 전으로 되돌렸습니다." : "보류했습니다.");
      if (input.action !== "hold") onChanged();
      onReviewed?.();
    } catch (reason) {
      notice.error(reason instanceof Error ? reason.message : "처리하지 못했습니다.");
    } finally {
      setBusy(false);
      await load();
    }
  };

  const ask = (id: string, action: "apply" | "undo", keys?: string[]) =>
    setPending({ id, input: { action, keys, confirmed: true }, title: action === "apply" ? "홈에 반영할까요?" : "반영 전으로 되돌릴까요?" });

  const locked = busy || blocked;

  return (
    <section className="mt-10 max-w-xl space-y-4">
      <div>
        <h2 className="font-serif text-2xl">홈 수정안</h2>
        <p className="mt-2 text-sm leading-6 text-[var(--cw-muted)]">내 AI가 블로그에 공개한 회사 지식을 바탕으로 수정안을 만들면, 여기서 비교해 보고 반영합니다. 반영하기 전에는 홈이 바뀌지 않습니다.</p>
      </div>

      {hideGuide ? null : <div className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5 text-sm leading-6">
        <h3 className="font-semibold">내 AI에게 홈 수정안 만들기를 시키는 방법</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-[var(--cw-body)]">
          <li><Link href="/dashboard/mcp" className="underline">MCP 토큰 관리</Link>에서 내 AI를 연결합니다.</li>
          <li>아래 문장을 복사해 내 AI에게 보냅니다.</li>
          <li>AI가 끝나면 새로 고침을 눌러 수정안을 확인합니다.</li>
        </ol>
        <p className="mt-3 select-all border border-[var(--cw-border)] bg-[var(--cw-paper)] p-3 text-[var(--cw-ink)]">{HOME_PROPOSAL_PROMPT}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={button} onClick={() => void copyWithNotice(HOME_PROPOSAL_PROMPT, "문장을 복사했습니다.")}>문장 복사</button>
          <button type="button" className={button} onClick={() => void load()}>새로 고침</button>
          <Link href="/dashboard/work-cards" className={button}>업무카드로 요청하기</Link>
        </div>
      </div>}

      {blocked ? <p role="status" className="text-sm font-semibold text-[var(--cw-accent)]">아래 홈 편집에 저장하지 않은 변경이 있습니다. 먼저 저장해 주세요.</p> : null}
      {error ? <p role="alert" className="text-sm text-[var(--cw-accent)]">{error}</p> : null}
      {!data && !error ? <p className="text-sm text-[var(--cw-muted)]">수정안을 불러오는 중입니다.</p> : null}
      {data && !data.proposals.length ? <p className="text-sm text-[var(--cw-muted)]">아직 올라온 수정안이 없습니다.</p> : null}

      {data?.proposals.map((proposal, index) => {
        const count = (state: ProposalItem["state"]) => proposal.items.filter((item) => item.state === state).length;
        return (
          <details key={proposal.id} open={index === 0} className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-4 md:p-5">
            <summary className="cursor-pointer text-sm font-semibold">
              {new Date(proposal.createdAt).toLocaleString("ko-KR")} 수정안 · 대기 {count("pending")} · 반영 {count("applied")} · 보류 {count("held")}
            </summary>
            {proposal.summary ? <p className="mt-3 text-sm leading-6 text-[var(--cw-body)]">{proposal.summary}</p> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              {count("pending") ? <>
                <button type="button" className={primary} disabled={locked} onClick={() => ask(proposal.id, "apply")}>전체 반영</button>
                <button type="button" className={button} disabled={busy} onClick={() => void review(proposal.id, { action: "hold" })}>전체 보류</button>
              </> : null}
              {count("applied") ? <button type="button" className={button} disabled={locked} onClick={() => ask(proposal.id, "undo")}>반영한 것 모두 되돌리기</button> : null}
            </div>
            <ul className="mt-4 space-y-5">
              {proposal.items.map((item) => (
                <li key={item.key} className="border-t border-[var(--cw-border)] pt-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="min-w-0 break-words text-sm font-semibold">{itemLabel(item)}</h4>
                    <span className="text-xs font-semibold text-[var(--cw-accent)]">{STATE[item.state]}</span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {item.state === "applied"
                      ? <Compare label="반영 전" value={describeValue(item.field, item.before)} />
                      : <Compare label="지금" value={describeValue(item.field, proposal.current[item.key])} />}
                    <Compare label="수정안" value={describeValue(item.field, item.value)} />
                  </div>
                  <Evidence item={item} />
                  {item.unsupportedNumbers.length ? <p className="mt-2 text-xs font-semibold text-[var(--cw-accent)]">근거 글에서 찾지 못한 숫자: {item.unsupportedNumbers.join(", ")}</p> : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.state !== "applied" ? <button type="button" className={button} disabled={locked} onClick={() => ask(proposal.id, "apply", [item.key])}>반영</button> : null}
                    {item.state === "pending" ? <button type="button" className={button} disabled={busy} onClick={() => void review(proposal.id, { action: "hold", keys: [item.key] })}>보류</button> : null}
                    {item.state === "applied" ? <button type="button" className={button} disabled={locked} onClick={() => ask(proposal.id, "undo", [item.key])}>되돌리기</button> : null}
                  </div>
                </li>
              ))}
            </ul>
          </details>
        );
      })}

      <ConfirmDialog
        isOpen={Boolean(pending)}
        title={pending?.title ?? ""}
        message={pending?.input.action === "undo"
          ? "반영하기 전 내용으로 돌아갑니다."
          : `${data?.published ? "홈이 공개 중이라 방문자에게 바로 보입니다.\n" : ""}확인되지 않은 숫자, 후기, 사람 이름, 내부 내용이 없는지 확인해 주세요.`}
        confirmText={pending?.input.action === "undo" ? "되돌리기" : "반영하기"}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) void review(pending.id, pending.input);
          setPending(null);
        }}
      />
    </section>
  );
}
