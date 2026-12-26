import { supabaseAdmin } from "@/lib/supabase";

export type McpConnection = {
  id: string;
  kind: "key" | "login";
  name: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export async function listOwnMcpConnections(userId: string): Promise<McpConnection[]> {
  const [{ data: keys, error: keyError }, { data: sessions, error: sessionError }] = await Promise.all([
    supabaseAdmin.from("cw_mcp_access_keys").select("id,key_prefix,created_at,last_used_at,revoked_at").eq("user_id", userId).order("created_at", { ascending: false }),
    supabaseAdmin.from("cw_mcp_sessions").select("id,client_id,created_at,last_used_at,revoked_at").eq("user_id", userId).order("created_at", { ascending: false }),
  ]);
  if (keyError || sessionError) throw new Error("에이전트 연결을 불러오지 못했습니다.");
  const clientIds = Array.from(new Set((sessions || []).map((row) => row.client_id).filter(Boolean)));
  const { data: clients } = clientIds.length
    ? await supabaseAdmin.from("cw_mcp_oauth_clients").select("id,client_name").in("id", clientIds)
    : { data: [] as { id: string; client_name: string }[] };
  const names = new Map((clients || []).map((row) => [row.id, row.client_name]));
  const keyRows: McpConnection[] = (keys || []).map((row) => ({
    id: row.id,
    kind: "key",
    name: `${row.key_prefix}…`,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
  }));
  const sessionRows: McpConnection[] = (sessions || []).map((row) => ({
    id: row.id,
    kind: "login",
    name: names.get(row.client_id) || "로그인 연결",
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
  }));
  return [...sessionRows, ...keyRows].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function revokeOwnMcpConnection(userId: string, kind: "key" | "login", id: string) {
  const now = new Date().toISOString();
  const table = kind === "key" ? "cw_mcp_access_keys" : "cw_mcp_sessions";
  const { data, error } = await supabaseAdmin.from(table).update({ revoked_at: now }).eq("id", id).eq("user_id", userId).is("revoked_at", null).select("id").maybeSingle();
  if (error) throw new Error("에이전트 연결을 끊지 못했습니다.");
  return Boolean(data);
}
