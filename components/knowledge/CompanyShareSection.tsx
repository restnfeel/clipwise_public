"use client";

import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notice } from "@/lib/notice";
import { errorMessage, hubFetch } from "@/components/knowledge/hub/hub-client";
import { SHARE_BLOG_CONFIRM } from "@/lib/knowledge/share-knowledge-rules";

type ShareRequest = {
  id: string;
  itemId: string;
  title: string;
  status: string;
  rejectReason: string | null;
  requesterName: string;
  publishToBlog?: boolean;
  blogLeftover?: boolean;
};

const STATUS_LABEL: Record<string, string> = { pending: "승인 대기", approved: "승인됨", rejected: "반려됨" };

export function CompanyShareSection({ onChanged }: { onChanged: () => void }) {
  const [siteRole, setSiteRole] = useState<string | null>(null);
  const [requests, setRequests] = useState<ShareRequest[]>([]);
  const [rejectTarget, setRejectTarget] = useState<ShareRequest | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [approveTarget, setApproveTarget] = useState<ShareRequest | null>(null);
  const [shareBlogTarget, setShareBlogTarget] = useState<ShareRequest | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const canApprove = siteRole === "representative" || siteRole === "admin";

  const load = useCallback(async () => {
    try {
      const [me, share] = await Promise.all([
        hubFetch<{ siteRole: string }>("/api/members/me", undefined, "내 역할을 읽지 못했습니다."),
        hubFetch<{ requests: ShareRequest[] }>("/api/knowledge/share", undefined, "공유 요청을 읽지 못했습니다."),
      ]);
      setSiteRole(me.siteRole);
      setRequests(share.requests || []);
    } catch (error) { notice.error(errorMessage(error, "공유 요청을 읽지 못했습니다.")); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const review = async (request: ShareRequest, decision: "approved" | "rejected", reason?: string, confirmedBlog = false) => {
    setBusyId(request.id);
    try {
      const result = await hubFetch<{ blog?: boolean }>(`/api/knowledge/share/${request.id}`, { method: "PATCH", body: { decision, rejectReason: reason, confirmedBlog: confirmedBlog || undefined } }, "공유 요청을 처리하지 못했습니다.");
      setShareBlogTarget(null);
      notice.success(decision === "approved" ? (result.blog ? "승인하고 블로그에 공개했습니다." : "회사 지식으로 승인했습니다.") : "공유 요청을 반려했습니다.");
      setRejectTarget(null);
      setRejectReason("");
      setApproveTarget(null);
      await load();
      onChanged();
    } catch (error) { notice.error(errorMessage(error, "공유 요청을 처리하지 못했습니다.")); }
    finally { setBusyId(null); }
  };

  const pending = requests.filter((request) => request.status === "pending");
  const mine = canApprove ? [] : requests.slice(0, 5);

  if (!canApprove && mine.length === 0) return null;
  if (canApprove && pending.length === 0) return null;

  return <div className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-4">
    <p className="text-sm font-semibold text-[var(--cw-ink)]">{canApprove ? `승인 대기 ${pending.length}건` : "내 요청 상태"}</p>
    <div className="mt-3 space-y-3">
      {(canApprove ? pending : mine).map((request) => <article key={request.id} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="min-w-0 text-sm font-semibold">{request.title}</h4>
          <span className="text-xs text-[var(--cw-muted)]">{request.publishToBlog ? "블로그 공개 요청" : "회사에 공유"} · {STATUS_LABEL[request.status] || request.status}</span>
        </div>
        {canApprove && <p className="mt-1 text-xs text-[var(--cw-muted)]">{request.requesterName}</p>}
        {request.rejectReason && <p className="mt-2 text-sm text-[var(--cw-body)]">반려 사유: {request.rejectReason}</p>}
        {canApprove && <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <button type="button" disabled={busyId === request.id} onClick={() => request.publishToBlog ? setApproveTarget(request) : request.blogLeftover ? setShareBlogTarget(request) : void review(request, "approved")} className="border border-[var(--cw-accent)] bg-[var(--cw-accent)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">승인</button>
          <button type="button" disabled={busyId === request.id} onClick={() => { setRejectTarget(request); setRejectReason(""); }} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold disabled:opacity-50">반려</button>
        </div>}
        {rejectTarget?.id === request.id && <div className="mt-3 space-y-2">
          <label className="block text-sm">반려 사유<textarea suppressHydrationWarning value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} className="mt-2 min-h-24 w-full border border-[var(--cw-border)] bg-[var(--cw-panel)] p-2 text-sm" /></label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busyId === request.id || !rejectReason.trim()} onClick={() => void review(request, "rejected", rejectReason)} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold disabled:opacity-50">반려하기</button>
            <button type="button" onClick={() => { setRejectTarget(null); setRejectReason(""); }} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold">취소</button>
          </div>
        </div>}
      </article>)}
    </div>
    <ConfirmDialog
      isOpen={approveTarget !== null}
      title="블로그 공개를 승인할까요?"
      message={`"${approveTarget?.title || ""}" 지식을 승인하면 회사 지식이 되고, 로그인 없이 누구나 볼 수 있는 블로그에도 공개됩니다. 원문은 공개하지 않습니다.`}
      confirmText="승인하고 공개"
      cancelText="취소"
      onConfirm={() => { if (approveTarget) void review(approveTarget, "approved"); }}
      onCancel={() => setApproveTarget(null)}
    />
    <ConfirmDialog
      isOpen={shareBlogTarget !== null}
      title="회사에 공유를 승인할까요?"
      message={`"${shareBlogTarget?.title || ""}" 지식을 승인하면 회사 지식이 됩니다. ${SHARE_BLOG_CONFIRM}.`}
      confirmText="승인하고 공유"
      cancelText="취소"
      onConfirm={() => { if (shareBlogTarget) void review(shareBlogTarget, "approved", undefined, true); }}
      onCancel={() => setShareBlogTarget(null)}
    />
  </div>;
}
