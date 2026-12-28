"use client";

import { useEffect, useMemo, useState } from "react";
import { copyWithNotice, notice } from "@/lib/notice";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { ColDef, ICellRendererParams } from "ag-grid-community";
import { CwDataGrid } from "@/components/grid/CwDataGrid";
import { canDisconnectAgent, ROLE_LABEL, SITE_ROLES, type SiteRole } from "@/lib/members/roles";

type Member = { id: string; email: string; name: string | null; status: string; siteRole: SiteRole };
type Invite = { id: string; email: string; siteRole: SiteRole; expiresAt: string };
type Me = { siteRole: SiteRole };
type Usage = { userId: string; connected: boolean; connectionCount: number; knowledgeCount: number; pendingShareCount: number; lastActivityAt: string | null };

const STATUS_LABEL: Record<string, string> = { active: "사용 중", suspended: "중지", pending: "대기" };

function activityLabel(value: string | null) {
  return value ? new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", dateStyle: "medium", timeStyle: "short" }) : "아직 활동 없음";
}

type UsageRow = Member & Partial<Omit<Usage, "userId">>;
type RowActions = { me: Me | null; patch: (id: string, payload: Record<string, string>) => void; suspend: (member: Member) => void };

const CELL_CONTROL = "h-9 border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 text-xs";

function RoleCell({ data, context }: ICellRendererParams<Member, unknown, RowActions>) {
  if (!data) return null;
  if (context.me?.siteRole !== "representative") return <span>{ROLE_LABEL[data.siteRole]}</span>;
  return (
    <select suppressHydrationWarning aria-label={`${data.name || data.email} 역할`} value={data.siteRole} onChange={(event) => context.patch(data.id, { action: "role", siteRole: event.target.value })} className={CELL_CONTROL}>
      {SITE_ROLES.map((role) => <option key={role} value={role}>{ROLE_LABEL[role]}</option>)}
    </select>
  );
}

function ActionCell({ data, context }: ICellRendererParams<Member, unknown, RowActions>) {
  if (!data) return null;
  return (
    <div className="flex h-full items-center gap-2">
      {data.status === "active" ? (
        <button type="button" onClick={() => context.suspend(data)} className={CELL_CONTROL}>중지</button>
      ) : (
        <button type="button" onClick={() => context.patch(data.id, { action: "reactivate" })} className={CELL_CONTROL}>다시 사용</button>
      )}
      {context.me && canDisconnectAgent(context.me.siteRole, data.siteRole, false) ? (
        <button type="button" onClick={() => context.patch(data.id, { action: "disconnect" })} className={CELL_CONTROL}>연결 끊기</button>
      ) : null}
    </div>
  );
}

const NAME_COLUMN: ColDef = { colId: "name", headerName: "이름", pinned: "left", width: 120, valueGetter: (p) => p.data ? p.data.name || p.data.email : "", filter: "agTextColumnFilter", tooltipField: "email" };

const USAGE_COLUMNS: ColDef<UsageRow>[] = [
  NAME_COLUMN,
  { colId: "connection", headerName: "에이전트 연결", width: 140, valueGetter: (p) => p.data?.connected ? `연결됨 · ${p.data.connectionCount}개` : "연결 없음" },
  { colId: "knowledge", headerName: "지식 수", width: 100, valueGetter: (p) => p.data?.knowledgeCount ?? 0 },
  { colId: "pending", headerName: "승인 대기", width: 110, valueGetter: (p) => p.data?.pendingShareCount ?? 0 },
  { field: "lastActivityAt", headerName: "최근 활동", flex: 1, minWidth: 200, valueFormatter: (p) => activityLabel(p.value ?? null) },
];

const MEMBER_COLUMNS: ColDef<Member>[] = [
  NAME_COLUMN,
  { field: "email", headerName: "이메일", flex: 1, minWidth: 200, filter: "agTextColumnFilter" },
  { colId: "role", headerName: "역할", width: 120, valueGetter: (p) => p.data ? ROLE_LABEL[p.data.siteRole] : "", cellRenderer: RoleCell },
  { colId: "status", headerName: "상태", width: 100, valueGetter: (p) => p.data ? STATUS_LABEL[p.data.status] || p.data.status : "" },
  { colId: "action", headerName: "관리", width: 180, sortable: false, valueGetter: (p) => `${p.data?.status}|${p.data?.siteRole}`, cellRenderer: ActionCell },
];

export function MemberAdminSection() {
  const [members, setMembers] = useState<Member[]>([]);
  const [usage, setUsage] = useState<Usage[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [email, setEmail] = useState("");
  const [siteRole, setSiteRole] = useState<SiteRole>("staff");
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<Member | null>(null);
  const [handoffToUserId, setHandoffToUserId] = useState("");

  const successors = useMemo(
    () => members.filter((member) => member.status === "active" && member.id !== suspendTarget?.id),
    [members, suspendTarget],
  );

  async function load() {
    setLoading(true);
    const [listResponse, meResponse, usageResponse] = await Promise.all([
      fetch("/api/members", { cache: "no-store" }),
      fetch("/api/members/me", { cache: "no-store" }),
      fetch("/api/members/usage", { cache: "no-store" }),
    ]);
    if (listResponse.status === 403 || usageResponse.status === 403) {
      setDenied(true);
      setLoading(false);
      return;
    }
    if (!listResponse.ok || !meResponse.ok || !usageResponse.ok) {
      notice.error("구성원 목록을 불러오지 못했습니다.");
      setLoading(false);
      return;
    }
    const list = (await listResponse.json()) as { members: Member[]; invites: Invite[] };
    const mine = (await meResponse.json()) as Me;
    const usageBody = (await usageResponse.json()) as { usage: Usage[] };
    setMembers(list.members);
    setUsage(usageBody.usage);
    setInvites(list.invites);
    setMe(mine);
    setDenied(false);
    setLoading(false);
  }

  useEffect(() => { void load(); }, []);

  async function invite() {
    const response = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, siteRole }),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string; mailSent?: boolean; mailCode?: string };
    if (!response.ok) {
      notice.error(body.error || "초대를 보내지 못했습니다.");
      return;
    }
    setEmail("");
    if (body.mailSent) notice.success("초대 메일을 보냈습니다.");
    else if (body.mailCode === "RESEND_DISABLED") notice.info("초대를 저장했습니다. 메일 설정이 없으니 로그인 주소를 직접 알려 주세요.");
    else notice.error("초대는 저장했지만 메일을 보내지 못했습니다. 로그인 주소를 직접 알려 주세요.");
    await load();
  }

  async function patch(id: string, payload: Record<string, string>) {
    const response = await fetch(`/api/members/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      notice.error(body.error || "요청을 처리하지 못했습니다.");
      return;
    }
    notice.success("저장되었습니다.");
    await load();
  }

  if (loading) return <p className="text-sm text-[var(--cw-muted)]">구성원 목록을 불러오는 중입니다.</p>;
  if (denied) return <p className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5 text-sm">구성원 관리와 이용 현황은 대표와 관리자만 볼 수 있습니다.</p>;

  const usageByUser = new Map(usage.map((item) => [item.userId, item]));
  const staffRows: UsageRow[] = members.filter((member) => member.siteRole === "staff").map((member) => ({ ...member, ...usageByUser.get(member.id) }));
  const rowActions: RowActions = {
    me,
    patch: (id, payload) => void patch(id, payload),
    suspend: (member) => { setSuspendTarget(member); setHandoffToUserId(""); },
  };

  return (
    <div className="space-y-8">
      <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5">
        <h2 className="font-serif text-2xl">구성원 초대</h2>
        <p className="mt-2 text-sm text-[var(--cw-body)]">초대한 이메일로 Google 로그인한 사람만 구성원이 됩니다.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_160px_auto]">
          <input suppressHydrationWarning value={email} onChange={(event) => setEmail(event.target.value)} type="email" placeholder="초대할 이메일" className="min-h-12 border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 text-sm" />
          <select suppressHydrationWarning value={siteRole} onChange={(event) => setSiteRole(event.target.value as SiteRole)} className="min-h-12 border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 text-sm">
            <option value="staff">구성원</option>
            {me?.siteRole === "representative" ? <option value="admin">관리자</option> : null}
            {me?.siteRole === "representative" ? <option value="representative">대표</option> : null}
          </select>
          <button type="button" onClick={() => void invite()} className="min-h-12 bg-[var(--cw-accent)] px-4 text-sm font-semibold text-white">초대하기</button>
        </div>
        {invites.length ? (
          <ul className="mt-4 space-y-2 text-sm text-[var(--cw-body)]">
            {invites.map((inviteItem) => <li key={inviteItem.id}>{inviteItem.email} · {ROLE_LABEL[inviteItem.siteRole]} · 대기 중</li>)}
          </ul>
        ) : <p className="mt-4 text-sm text-[var(--cw-muted)]">대기 중인 초대가 없습니다.</p>}
        {invites.length ? (
          <button type="button" onClick={() => void copyWithNotice(`${window.location.origin}/login`, "로그인 주소를 복사했습니다.")} className="mt-3 border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold">로그인 주소 복사</button>
        ) : null}
      </section>

      <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5">
        <h2 className="font-serif text-2xl">구성원 이용 현황</h2>
        <p className="mt-2 text-sm text-[var(--cw-body)]">연결 상태, 지식 수, 승인 대기 건수, 최근 활동만 보여 줍니다. 지식 내용은 지식 화면에서 공개 범위에 따라 봅니다.</p>
        {staffRows.length ? (
          <div className="mt-4">
            <CwDataGrid<UsageRow> rowData={staffRows} columnDefs={USAGE_COLUMNS} getRowId={(params) => params.data.id} />
          </div>
        ) : <p className="mt-4 text-sm text-[var(--cw-muted)]">아직 초대를 받아 들어온 구성원이 없습니다.</p>}
      </section>

      <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5">
        <h2 className="font-serif text-2xl">구성원 목록</h2>
        <div className="mt-4">
          <CwDataGrid<Member> rowData={members} columnDefs={MEMBER_COLUMNS} getRowId={(params) => params.data.id} context={rowActions} rowHeight={48} />
        </div>
      </section>

      <ConfirmDialog
        isOpen={Boolean(suspendTarget)}
        title="계정을 중지할까요?"
        message="중지하면 웹 로그인과 에이전트 접근이 함께 막힙니다. 업무 지식은 고른 구성원이 이어서 봅니다."
        confirmText="중지하기"
        type="danger"
        onCancel={() => setSuspendTarget(null)}
        onConfirm={() => {
          if (!suspendTarget || !handoffToUserId) {
            notice.error("업무를 이어받을 구성원을 골라 주세요.");
            return;
          }
          const id = suspendTarget.id;
          setSuspendTarget(null);
          void patch(id, { action: "suspend", handoffToUserId });
        }}
      />
      {suspendTarget ? (
        <div className="fixed inset-x-4 bottom-4 z-[80] border border-[var(--cw-border)] bg-[var(--cw-panel)] p-4 shadow-lg md:left-auto md:right-8 md:w-96">
          <label className="block text-sm font-semibold">업무를 이어받을 구성원
            <select suppressHydrationWarning value={handoffToUserId} onChange={(event) => setHandoffToUserId(event.target.value)} className="mt-2 min-h-12 w-full border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 text-sm">
              <option value="">선택하세요</option>
              {successors.map((member) => <option key={member.id} value={member.id}>{member.name || member.email}</option>)}
            </select>
          </label>
        </div>
      ) : null}
    </div>
  );
}
