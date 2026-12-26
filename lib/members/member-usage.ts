import { supabaseAdmin } from "@/lib/supabase";
import { loadMember } from "@/lib/members/active-user";
import { MemberError } from "@/lib/members/member-error";
import { canViewMemberUsage, latestActivityAt, usageVisibleMembers } from "@/lib/members/member-usage-rules";
import { isSiteRole, type SiteRole } from "@/lib/members/roles";

export type MemberUsageItem = {
  userId: string;
  connected: boolean;
  connectionCount: number;
  knowledgeCount: number;
  pendingShareCount: number;
  lastActivityAt: string | null;
};

export async function listMemberUsage(actorId: string): Promise<MemberUsageItem[]> {
  const actor = await loadMember(actorId);
  if (!actor || actor.status !== "active") throw new MemberError("UNAUTHORIZED", "로그인이 필요합니다.", 401);
  if (!canViewMemberUsage(actor.siteRole)) throw new MemberError("FORBIDDEN", "이용 현황은 대표와 관리자만 볼 수 있습니다.", 403);

  const { data: users, error } = await supabaseAdmin.from("users").select("id,site_role,status").neq("status", "deleted");
  if (error) throw new MemberError("STORAGE_ERROR", "이용 현황을 불러오지 못했습니다.", 503);
  const staff = usageVisibleMembers((users || []).flatMap((row) => isSiteRole(row.site_role) ? [{ id: row.id as string, siteRole: row.site_role as SiteRole }] : []));
  if (!staff.length) return [];

  const staffIds = staff.map((row) => row.id);
  const slugs = staffIds.map((id) => `personal-${id}`);
  const [workspacesResult, keysResult, sessionsResult, requestsResult] = await Promise.all([
    supabaseAdmin.from("cw_workspaces").select("id,slug").in("slug", slugs),
    supabaseAdmin.from("cw_mcp_access_keys").select("user_id,created_at,last_used_at,revoked_at").in("user_id", staffIds),
    supabaseAdmin.from("cw_mcp_sessions").select("user_id,created_at,last_used_at,revoked_at").in("user_id", staffIds),
    supabaseAdmin.from("cw_knowledge_share_requests").select("requested_by,status,created_at").in("requested_by", staffIds),
  ]);
  if (workspacesResult.error || keysResult.error || sessionsResult.error || requestsResult.error) {
    throw new MemberError("STORAGE_ERROR", "이용 현황을 불러오지 못했습니다.", 503);
  }

  const workspaceByUser = new Map((workspacesResult.data || []).map((row) => [String(row.slug).replace(/^personal-/, ""), row.id as string]));
  const workspaceIds = Array.from(workspaceByUser.values());
  const knowledgeResult = workspaceIds.length
    ? await supabaseAdmin.from("cw_knowledge_items").select("workspace_id,updated_at").in("workspace_id", workspaceIds)
    : { data: [] as { workspace_id: string; updated_at: string }[], error: null };
  if (knowledgeResult.error) throw new MemberError("STORAGE_ERROR", "이용 현황을 불러오지 못했습니다.", 503);

  const keys = keysResult.data || [];
  const sessions = sessionsResult.data || [];
  const requests = requestsResult.data || [];
  const knowledge = knowledgeResult.data || [];

  return staff.map((member) => {
    const workspaceId = workspaceByUser.get(member.id);
    const items = knowledge.filter((row) => row.workspace_id === workspaceId);
    const memberKeys = keys.filter((row) => row.user_id === member.id);
    const memberSessions = sessions.filter((row) => row.user_id === member.id);
    const memberRequests = requests.filter((row) => row.requested_by === member.id);
    const activeConnections = [...memberKeys, ...memberSessions].filter((row) => !row.revoked_at);
    return {
      userId: member.id,
      connected: activeConnections.length > 0,
      connectionCount: activeConnections.length,
      knowledgeCount: items.length,
      pendingShareCount: memberRequests.filter((row) => row.status === "pending").length,
      lastActivityAt: latestActivityAt([
        ...items.map((row) => row.updated_at),
        ...memberKeys.map((row) => row.last_used_at || row.created_at),
        ...memberSessions.map((row) => row.last_used_at || row.created_at),
        ...memberRequests.map((row) => row.created_at),
      ]),
    };
  });
}
