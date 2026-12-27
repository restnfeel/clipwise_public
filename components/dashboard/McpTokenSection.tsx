"use client";
import { useEffect, useState } from "react";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { Copy, KeyRound, Loader2 } from "lucide-react";
import { CwDataGrid } from "@/components/grid/CwDataGrid";
import { copyWithNotice, notice } from "@/lib/notice";

type Connection = { id: string; kind: "key" | "login"; name: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null; expired: boolean };

function formatWhen(value: string | null) {
  return value ? new Date(value).toLocaleString("ko-KR") : "아직 사용하지 않음";
}

type RowActions = { revoke: (connection: Connection) => void };

function ActionCell({ data, context }: ICellRendererParams<Connection, unknown, RowActions>) {
  if (!data) return null;
  return data.revokedAt || data.expired
    ? <span className="text-xs text-[var(--cw-muted)]">{data.revokedAt ? "끊김" : "만료됨"}</span>
    : <button type="button" onClick={() => context.revoke(data)} className="text-xs text-red-600">연결 끊기</button>;
}

const COLUMNS: ColDef<Connection>[] = [
  { field: "name", headerName: "이름", flex: 1, minWidth: 160, filter: "agTextColumnFilter", tooltipField: "name" },
  { colId: "kind", headerName: "방식", width: 130, valueGetter: (p) => p.data?.kind === "login" ? "로그인 연결" : "접속 키" },
  { field: "createdAt", headerName: "만든 날", width: 210, valueFormatter: (p) => formatWhen(p.value ?? null) },
  { field: "lastUsedAt", headerName: "마지막 사용", width: 210, valueFormatter: (p) => formatWhen(p.value ?? null) },
  { colId: "action", headerName: "관리", width: 110, pinned: "right", sortable: false, valueGetter: (p) => p.data?.revokedAt ?? "", cellRenderer: ActionCell },
];

export function McpTokenSection() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [mcpUrl, setMcpUrl] = useState("");
  const [issued, setIssued] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [issuing, setIssuing] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/mcp/keys", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "에이전트 연결을 불러오지 못했습니다.");
      setConnections(body.connections || []);
      setMcpUrl(body.mcpUrl || "");
    } catch (error) {
      notice.error(error instanceof Error ? error.message : "에이전트 연결을 불러오지 못했습니다.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const issue = async () => {
    setIssuing(true);
    try {
      const response = await fetch("/api/mcp/keys", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "MCP 키를 발급하지 못했습니다.");
      setIssued(body.key);
      notice.success("MCP 키를 발급했습니다. 원문은 지금만 표시됩니다.");
      await load();
    } catch (error) {
      notice.error(error instanceof Error ? error.message : "MCP 키를 발급하지 못했습니다.");
    } finally {
      setIssuing(false);
    }
  };

  const revoke = async (connection: Connection) => {
    const message = connection.kind === "login"
      ? `${connection.name} 연결을 끊을까요? 이 앱으로 로그인한 모든 기기가 끊기고, 다시 쓰려면 새로 로그인해야 합니다.`
      : "이 접속 키를 끊을까요? 되돌릴 수 없습니다.";
    if (!window.confirm(message)) return;
    const response = await fetch(`/api/mcp/keys?id=${encodeURIComponent(connection.id)}&kind=${connection.kind}`, { method: "DELETE" });
    if (!response.ok) { notice.error("에이전트 연결을 끊지 못했습니다."); return; }
    setIssued(null);
    await load();
    notice.success("에이전트 연결을 끊었습니다.");
  };

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-[var(--cw-accent)]" /></div>;

  return (
    <div className="space-y-6">
      <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-6">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--cw-accent)]">처음 연결하기</p>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm leading-7 text-[var(--cw-body)]">
          <li>아래 MCP 주소를 복사합니다.</li>
          <li>쓰는 에이전트 앱에서 이 주소를 추가하고, 로그인하거나 접속 키를 넣습니다.</li>
          <li>연결이 끝나면 아래 목록에서 이름, 만든 날, 마지막 사용일을 확인합니다.</li>
        </ol>
        <p className="mt-4 text-sm leading-7 text-[var(--cw-body)]">연결한 에이전트가 저장한 내용은 대표와 관리자가 볼 수 있습니다. 연결마다 본인 권한만 적용됩니다.</p>
        <code className="mt-4 block break-all border border-[var(--cw-border)] bg-[var(--cw-paper)] p-3 text-sm">{mcpUrl}</code>
        <button type="button" onClick={() => void copyWithNotice(mcpUrl, "MCP 주소를 복사했습니다.")} className="mt-3 inline-flex items-center gap-2 border border-[var(--cw-border)] px-3 py-2 text-xs"><Copy className="h-3.5 w-3.5" /> 주소 복사</button>
      </section>
      <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-[var(--cw-accent)]">내 연결</p>
            <h2 className="mt-2 font-serif text-2xl">에이전트 연결</h2>
          </div>
          <button type="button" onClick={() => void issue()} disabled={issuing} className="inline-flex items-center gap-2 border border-[var(--cw-accent)] bg-[var(--cw-accent)] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"><KeyRound className="h-4 w-4" />{issuing ? "발급 중…" : "접속 키 발급"}</button>
        </div>
        {issued ? <div className="mt-5 border border-[var(--cw-accent)] bg-[var(--cw-paper)] p-4"><p className="text-xs font-semibold text-[var(--cw-accent)]">다시 표시되지 않는 키입니다.</p><code className="mt-2 block break-all text-xs">{issued}</code><button type="button" onClick={() => void copyWithNotice(issued, "MCP 키를 복사했습니다.")} className="mt-3 inline-flex items-center gap-2 border border-[var(--cw-accent)] px-3 py-2 text-xs"><Copy className="h-3.5 w-3.5" /> 키 복사</button></div> : null}
        <div className="mt-6">
          {connections.length === 0 ? <p className="py-8 text-sm text-[var(--cw-muted)]">아직 연결이 없습니다.</p> : (
            <CwDataGrid<Connection> rowData={connections} columnDefs={COLUMNS} context={{ revoke: (connection: Connection) => void revoke(connection) }} getRowId={(p) => `${p.data.kind}-${p.data.id}`} />
          )}
        </div>
      </section>
    </div>
  );
}
