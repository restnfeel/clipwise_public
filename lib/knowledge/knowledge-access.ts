import { supabaseAdmin } from "@/lib/supabase";
import { isSiteRole, type SiteRole } from "@/lib/members/roles";
import { workspaceIdsForUser } from "@/lib/connector/workspace-scope";
import { canViewStaffWorkKnowledge, knowledgeItemReadable } from "@/lib/knowledge/work-knowledge";

export { canViewStaffWorkKnowledge, knowledgeItemReadable };

export async function siteRoleForUser(userId: string): Promise<SiteRole | null> {
  const { data } = await supabaseAdmin.from("users").select("site_role,status").eq("id", userId).maybeSingle();
  if (!data || data.status !== "active" || !isSiteRole(data.site_role)) return null;
  return data.site_role;
}

export type KnowledgeReadAccess = {
  workspaceIds: string[];
  ownWorkspaceIds: string[];
  includeCompany: boolean;
  role: SiteRole | null;
  canViewStaff: boolean;
};

export async function knowledgeReadAccess(userId: string): Promise<KnowledgeReadAccess> {
  const role = await siteRoleForUser(userId);
  const ownWorkspaceIds = await workspaceIdsForUser(userId);
  if (!canViewStaffWorkKnowledge(role)) {
    return { workspaceIds: ownWorkspaceIds, ownWorkspaceIds, includeCompany: true, role, canViewStaff: false };
  }
  const { data: members } = await supabaseAdmin.from("users").select("id").neq("status", "deleted");
  const slugs = (members || []).map((row) => `personal-${row.id}`);
  const { data: workspaces } = slugs.length
    ? await supabaseAdmin.from("cw_workspaces").select("id").in("slug", slugs)
    : { data: [] as { id: string }[] };
  const workspaceIds = Array.from(new Set([...ownWorkspaceIds, ...((workspaces || []).map((row) => row.id))]));
  return { workspaceIds, ownWorkspaceIds, includeCompany: true, role, canViewStaff: true };
}
