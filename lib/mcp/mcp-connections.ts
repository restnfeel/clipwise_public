import { supabaseAdmin } from "@/lib/supabase";

export type McpConnection = {
  id: string;
  kind: "key" | "login";
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  expired: boolean;
};

export type McpSessionRow = {
  id: string;
  client_id: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  refresh_expires_at: string;
};

const UNNAMED_APP = "로그인 연결";

/**
 * 로그인할 때마다 세션이 한 줄씩 쌓이므로 앱 이름별로 묶는다.
 * 살아 있는 세션이 하나라도 있으면 그 앱은 연결 중이다.
 */
export function groupLoginSessions(sessions: McpSessionRow[], names: Map<string, string>, now = Date.now()): McpConnection[] {
  const groups = new Map<string, McpSessionRow[]>();
  for (const row of sessions) {
    const name = names.get(row.client_id) || UNNAMED_APP;
    groups.set(name, [...(groups.get(name) || []), row]);
  }
  return Array.from(groups, ([name, rows]) => {
    const alive = rows.filter((row) => !row.revoked_at && Date.parse(row.refresh_expires_at) > now);
    const shown = alive.length ? alive : rows;
    const latest = (values: (string | null)[]) => values.filter((value): value is string => Boolean(value)).sort().pop() || null;
    const revoked = !alive.length && rows.every((row) => row.revoked_at);
    return {
      id: shown[0].id,
      kind: "login" as const,
      name,
      createdAt: shown.map((row) => row.created_at).sort()[0],
      lastUsedAt: latest(rows.map((row) => row.last_used_at)),
      revokedAt: revoked ? latest(rows.map((row) => row.revoked_at)) : null,
      expired: !alive.length && !revoked,
    };
  });
}

async function clientNames(clientIds: string[]) {
  const ids = Array.from(new Set(clientIds.filter(Boolean)));
  if (!ids.length) return new Map<string, string>();
  const { data, error } = await supabaseAdmin.from("cw_mcp_oauth_clients").select("id,client_name").in("id", ids);
  if (error) throw new Error("에이전트 연결을 불러오지 못했습니다.");
  return new Map<string, string>((data || []).map((row) => [row.id, row.client_name]));
}

export async function listOwnMcpConnections(userId: string): Promise<McpConnection[]> {
  const [{ data: keys, error: keyError }, { data: sessions, error: sessionError }] = await Promise.all([
    supabaseAdmin.from("cw_mcp_access_keys").select("id,key_prefix,created_at,last_used_at,revoked_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabaseAdmin.from("cw_mcp_sessions").select("id,client_id,created_at,last_used_at,revoked_at,refresh_expires_at").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  if (keyError || sessionError) throw new Error("에이전트 연결을 불러오지 못했습니다.");
  const names = await clientNames((sessions || []).map((row) => row.client_id));
  const keyRows: McpConnection[] = (keys || []).map((row) => ({
    id: row.id,
    kind: "key",
    name: `${row.key_prefix}…`,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
    expired: false,
  }));
  const sessionRows = groupLoginSessions(sessions || [], names);
  return [...sessionRows, ...keyRows].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

/** 로그인 연결은 같은 앱 이름의 세션을 한 번에 끊는다. 접속 키는 한 개씩 끊는다. */
export async function revokeOwnMcpConnection(userId: string, kind: "key" | "login", id: string) {
  const now = new Date().toISOString();
  if (kind === "key") {
    const { data, error } = await supabaseAdmin.from("cw_mcp_access_keys").update({ revoked_at: now }).eq("id", id).eq("user_id", userId).is("revoked_at", null).select("id").maybeSingle();
    if (error) throw new Error("에이전트 연결을 끊지 못했습니다.");
    return Boolean(data);
  }
  const { data: sessions, error: readError } = await supabaseAdmin.from("cw_mcp_sessions").select("id,client_id").eq("user_id", userId);
  if (readError) throw new Error("에이전트 연결을 끊지 못했습니다.");
  const target = (sessions || []).find((row) => row.id === id);
  if (!target) return false;
  const names = await clientNames((sessions || []).map((row) => row.client_id));
  const appName = (clientId: string) => names.get(clientId) || UNNAMED_APP;
  const ids = (sessions || []).filter((row) => appName(row.client_id) === appName(target.client_id)).map((row) => row.id);
  const { data, error } = await supabaseAdmin.from("cw_mcp_sessions").update({ revoked_at: now }).in("id", ids).eq("user_id", userId).is("revoked_at", null).select("id");
  if (error) throw new Error("에이전트 연결을 끊지 못했습니다.");
  return Boolean(data?.length);
}
