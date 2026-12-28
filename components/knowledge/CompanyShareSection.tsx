"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColDef } from "ag-grid-community";
import type { CustomCellRendererProps } from "ag-grid-react";
import { CwDataGrid } from "@/components/grid/CwDataGrid";
import { GRID_ACTION_CLASS } from "@/components/grid/cw-grid-cells";
import { notice } from "@/lib/notice";
import { errorMessage, hubFetch, type KnowledgeItem } from "@/components/knowledge/hub/hub-client";

type ShareRequest = {
  id: string;
  itemId: string;
  title: string;
  body: string;
  status: string;
  rejectReason: string | null;
  requesterName: string;
};

const STATUS_LABEL: Record<string, string> = { pending: "승인 대기", approved: "승인됨", rejected: "반려됨", none: "요청 전" };

// 이 건수를 넘으면 카드를 쌓지 않고 표로 보여 준다.
const CARD_LIMIT = 10;
const scopeLabel = (item: KnowledgeItem) => item.knowledge_scope === "company" ? "회사 지식" : "업무 지식";
const shareLabel = (item: KnowledgeItem) => STATUS_LABEL[item.share_status || "none"] || item.share_status || "";

type RowActions = { busyId: string | null; canApprove: boolean; requestShare: (item: KnowledgeItem) => void; unshare: (item: KnowledgeItem) => void };

function ShareCell({ data, context }: CustomCellRendererProps<KnowledgeItem, unknown, RowActions>) {
  if (!data || data.share_status === "pending" || data.knowledge_scope === "company") return null;
  return <button type="button" disabled={context.busyId === data.id} onClick={() => context.requestShare(data)} className={GRID_ACTION_CLASS}>{context.canApprove ? "올리기" : "공유 요청"}</button>;
}

function UnshareCell({ data, context }: CustomCellRendererProps<KnowledgeItem, unknown, RowActions>) {
  return data ? <button type="button" disabled={context.busyId === data.id} onClick={() => context.unshare(data)} className={GRID_ACTION_CLASS}>빼기</button> : null;
}

const TITLE_COLUMN: ColDef<KnowledgeItem> = { field: "title", headerName: "제목", flex: 1, minWidth: 130, filter: "agTextColumnFilter", tooltipField: "title" };
const OWN_COLUMNS: ColDef<KnowledgeItem>[] = [
  TITLE_COLUMN,
  { colId: "scope", headerName: "구분", width: 110, valueGetter: (p) => p.data ? scopeLabel(p.data) : "", filter: "agTextColumnFilter" },
  { colId: "share", headerName: "상태", width: 120, valueGetter: (p) => p.data ? shareLabel(p.data) : "", filter: "agTextColumnFilter", tooltipValueGetter: (p) => p.data?.share_reject_reason ? `반려 사유: ${p.data.share_reject_reason}` : undefined },
  { colId: "action", headerName: "공유", width: 112, pinned: "right", sortable: false, valueGetter: (p) => `${p.data?.share_status}|${p.data?.knowledge_scope}`, cellRenderer: ShareCell },
];
const COMPANY_COLUMNS: ColDef<KnowledgeItem>[] = [TITLE_COLUMN, { colId: "action", headerName: "회사 지식에서 빼기", width: 140, pinned: "right", sortable: false, cellRenderer: UnshareCell }];

export function CompanyShareSection({ items, onChanged }: { items: KnowledgeItem[]; onChanged: () => void }) {
  const [siteRole, setSiteRole] = useState<string | null>(null);
  const [requests, setRequests] = useState<ShareRequest[]>([]);
  const [rejectTarget, setRejectTarget] = useState<ShareRequest | null>(null);
  const [rejectReason, setRejectReason] = useState("");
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

  useEffect(() => { void load(); }, [load, items]);

  const ownItems = useMemo(() => items.filter((item) => item.owned === true), [items]);
  const companyItems = useMemo(() => items.filter((item) => item.knowledge_scope === "company"), [items]);

  const requestShare = async (item: KnowledgeItem) => {
    setBusyId(item.id);
    try {
      const result = await hubFetch<{ status: string; direct?: boolean }>("/api/knowledge/share", { method: "POST", body: { itemId: item.id } }, "공유 요청을 보내지 못했습니다.");
      notice.success(result.direct ? "회사 지식으로 올렸습니다." : "회사 지식 공유를 요청했습니다.");
      await load();
      onChanged();
    } catch (error) { notice.error(errorMessage(error, "공유 요청을 보내지 못했습니다.")); }
    finally { setBusyId(null); }
  };

  const review = async (request: ShareRequest, decision: "approved" | "rejected", reason?: string) => {
    setBusyId(request.id);
    try {
      await hubFetch(`/api/knowledge/share/${request.id}`, { method: "PATCH", body: { decision, rejectReason: reason } }, "공유 요청을 처리하지 못했습니다.");
      notice.success(decision === "approved" ? "회사 지식으로 승인했습니다." : "공유 요청을 반려했습니다.");
      setRejectTarget(null);
      setRejectReason("");
      await load();
      onChanged();
    } catch (error) { notice.error(errorMessage(error, "공유 요청을 처리하지 못했습니다.")); }
    finally { setBusyId(null); }
  };

  const unshare = async (item: KnowledgeItem) => {
    setBusyId(item.id);
    try {
      await hubFetch(`/api/knowledge/${item.id}/share`, { method: "DELETE" }, "회사 지식에서 빼지 못했습니다.");
      notice.success("회사 지식에서 뺐습니다. 작성자의 업무 지식에는 남아 있습니다.");
      await load();
      onChanged();
    } catch (error) { notice.error(errorMessage(error, "회사 지식에서 빼지 못했습니다.")); }
    finally { setBusyId(null); }
  };

  const actions: RowActions = { busyId, canApprove, requestShare: (item) => void requestShare(item), unshare: (item) => void unshare(item) };
  const table = (rows: KnowledgeItem[], columns: ColDef<KnowledgeItem>[]) => <CwDataGrid<KnowledgeItem>
    rowData={rows}
    columnDefs={columns}
    context={actions}
    getRowId={(p) => p.data.id}
    rowHeight={44}
  />;

  return <div className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5 md:p-6">
    <h3 className="font-serif text-2xl">회사 지식 공유</h3>
    <p className="mt-2 text-sm leading-7 text-[var(--cw-body)]">구성원 지식은 대표나 관리자가 승인한 뒤에만 회사 지식이 됩니다. 대표와 관리자는 자기 지식을 바로 올릴 수 있습니다. 승인한 뒤 내용을 고치면 다시 승인을 받습니다.</p>

    {canApprove && <div className="mt-5 space-y-3">
      <p className="text-sm font-semibold text-[var(--cw-ink)]">승인 대기</p>
      {requests.filter((request) => request.status === "pending").length === 0
        ? <p className="text-sm text-[var(--cw-muted)]">대기 중인 요청이 없습니다.</p>
        : requests.filter((request) => request.status === "pending").map((request) => <article key={request.id} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4">
          <p className="text-xs text-[var(--cw-muted)]">{request.requesterName}</p>
          <h4 className="mt-1 font-semibold">{request.title}</h4>
          <p className="mt-2 line-clamp-3 text-sm leading-6 text-[var(--cw-body)]">{request.body}</p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <button type="button" disabled={busyId === request.id} onClick={() => void review(request, "approved")} className="border border-[var(--cw-accent)] bg-[var(--cw-accent)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">승인</button>
            <button type="button" disabled={busyId === request.id} onClick={() => { setRejectTarget(request); setRejectReason(""); }} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold disabled:opacity-50">반려</button>
          </div>
          {rejectTarget?.id === request.id && <div className="mt-3 space-y-2">
            <label className="block text-sm">반려 사유<textarea suppressHydrationWarning value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} className="mt-2 min-h-24 w-full border border-[var(--cw-border)] bg-[var(--cw-panel)] p-2 text-sm" /></label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button type="button" disabled={busyId === request.id || !rejectReason.trim()} onClick={() => void review(request, "rejected", rejectReason)} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold disabled:opacity-50">반려하기</button>
              <button type="button" onClick={() => { setRejectTarget(null); setRejectReason(""); }} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold">취소</button>
            </div>
          </div>}
        </article>)}
    </div>}

    <div className="mt-5 space-y-3">
      <p className="text-sm font-semibold text-[var(--cw-ink)]">{canApprove ? "내 지식과 요청 상태" : "내 요청 상태"}</p>
      {ownItems.length === 0 && requests.length === 0
        ? <p className="text-sm text-[var(--cw-muted)]">공유할 내 업무 지식이 없습니다.</p>
        : ownItems.length > CARD_LIMIT ? table(ownItems, OWN_COLUMNS)
        : ownItems.map((item) => <article key={item.id} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="min-w-0 font-semibold">{item.title}</h4>
            <span className="text-xs text-[var(--cw-muted)]">{item.knowledge_scope === "company" ? "회사 지식" : "업무 지식"} · {STATUS_LABEL[item.share_status || "none"] || item.share_status}</span>
          </div>
          {item.share_reject_reason && <p className="mt-2 text-sm text-[var(--cw-body)]">반려 사유: {item.share_reject_reason}</p>}
          {item.share_status !== "pending" && item.knowledge_scope !== "company" && <button type="button" disabled={busyId === item.id} onClick={() => void requestShare(item)} className="mt-3 border border-[var(--cw-accent)] px-3 py-2 text-xs font-semibold text-[var(--cw-accent)] disabled:opacity-50">{canApprove ? "회사 지식으로 올리기" : "회사 지식 공유 요청"}</button>}
        </article>)}
      {!canApprove && requests.filter((request) => request.status !== "pending" || !ownItems.some((item) => item.id === request.itemId)).map((request) => <article key={request.id} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="min-w-0 font-semibold">{request.title}</h4>
          <span className="text-xs text-[var(--cw-muted)]">{STATUS_LABEL[request.status] || request.status}</span>
        </div>
        {request.rejectReason && <p className="mt-2 text-sm text-[var(--cw-body)]">반려 사유: {request.rejectReason}</p>}
      </article>)}
    </div>

    {canApprove && companyItems.length > 0 && <div className="mt-5 space-y-3">
      <p className="text-sm font-semibold text-[var(--cw-ink)]">회사 지식에서 빼기</p>
      {companyItems.length > CARD_LIMIT ? table(companyItems, COMPANY_COLUMNS) : companyItems.map((item) => <article key={item.id} className="flex flex-col gap-3 border border-[var(--cw-border)] bg-[var(--cw-paper)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <h4 className="min-w-0 font-semibold">{item.title}</h4>
        <button type="button" disabled={busyId === item.id} onClick={() => void unshare(item)} className="border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold disabled:opacity-50">회사 지식에서 빼기</button>
      </article>)}
    </div>}

  </div>;
}
