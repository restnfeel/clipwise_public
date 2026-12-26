import { workspaceIdsForUser } from "@/lib/connector/workspace-scope";
import { ArchiveError, archiveStatusFor, readArchiveItem } from "@/lib/knowledge/archive/archive-server";
import { knowledgeReadAccess } from "@/lib/knowledge/knowledge-access";
import { HOME_SECTION_KEYS } from "@/lib/home/content";
import { canEditHome, canPostKnowledgeOnHome } from "@/lib/home/home-access";
import { loadMember } from "@/lib/members/active-user";
import { supabaseAdmin } from "@/lib/supabase";
import { canReviewWorkspace } from "@/lib/workspace/workspace-settings";

export async function archiveAccess(userId: string, itemId: string, forHome = false) {
  const member = await loadMember(userId);
  const manager = Boolean(member && member.status === "active" && canEditHome(member.siteRole));
  const access = manager ? await knowledgeReadAccess(userId) : null;
  const workspaceIds = manager && access ? access.workspaceIds : await workspaceIdsForUser(userId);
  const item = await readArchiveItem(itemId, workspaceIds);
  if (forHome) {
    const archived = (await archiveStatusFor([itemId])).get(itemId)?.status === "published";
    if (!canPostKnowledgeOnHome({ role: member?.siteRole ?? null, knowledgeScope: (item as { knowledge_scope?: string }).knowledge_scope, archived })) {
      throw new ArchiveError("FORBIDDEN", "회사 지식만 대표와 관리자가 홍보 홈에 올릴 수 있습니다.", 403);
    }
    return { userId, workspaceIds, item };
  }
  if (!(await canReviewWorkspace(userId, item.workspace_id)) && !(manager && (item as { knowledge_scope?: string }).knowledge_scope === "company")) {
    throw new ArchiveError("FORBIDDEN", "이 워크스페이스의 검수 권한이 필요합니다.", 403);
  }
  return { userId, workspaceIds, item };
}

/** 공개한 회사 지식의 홈 칸을 저장한다. null 이면 홈에서만 뺀다. */
export async function saveHomeSection(itemId: string, workspaceIds: string[], body: { homeSection?: unknown; confirmed?: unknown } | null) {
  const section = body?.homeSection ?? null;
  if (section !== null && !HOME_SECTION_KEYS.includes(section as string)) throw new ArchiveError("INVALID_SECTION", "지원하지 않는 홈 칸입니다.", 400);
  if (section !== null && body?.confirmed !== true) throw new ArchiveError("CONFIRM_REQUIRED", "사람 이름, 내부 결정, 할 일이 없는지 확인한 뒤에 올려 주세요.", 400);
  const { error } = await supabaseAdmin.from("cw_knowledge_items").update({ home_section: section }).eq("id", itemId).in("workspace_id", workspaceIds);
  if (error) throw new ArchiveError("SAVE_FAILED", "저장하지 못했습니다. 데이터베이스 업데이트가 필요합니다.", 500);
  return section;
}
