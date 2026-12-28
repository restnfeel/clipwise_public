import { canViewStaffWorkKnowledge } from "./work-knowledge";

export function canApproveCompanyShare(role: string | null): boolean {
  return canViewStaffWorkKnowledge(role);
}

export function canPublishOwnKnowledgeDirectly(role: string | null): boolean {
  return canViewStaffWorkKnowledge(role);
}

export const SHARE_BLOG_CONFIRM = "공유하면 블로그에도 바로 공개됩니다";

/** 회사 지식이 아닌데 예전 공개 표시가 있으면, 회사에 공유하는 순간 블로그에 보인다. */
export function shareWouldPublishLeftoverBlog(knowledgeScope: string | null | undefined, archiveStatus: string | null | undefined) {
  return knowledgeScope !== "company" && archiveStatus === "published";
}

export function shareNeedsBlogConfirm(knowledgeScope: string | null | undefined, archiveStatus: string | null | undefined, confirmed: boolean) {
  return shareWouldPublishLeftoverBlog(knowledgeScope, archiveStatus) && !confirmed;
}

export function applyCompanyView(
  item: Record<string, unknown>,
  viewer: { userId: string; canViewStaff: boolean; ownWorkspaceIds: string[] },
) {
  const own = typeof item.workspace_id === "string" && viewer.ownWorkspaceIds.includes(item.workspace_id);
  if (item.knowledge_scope !== "company" || own || viewer.canViewStaff) return item;
  return {
    ...item,
    title: typeof item.company_title === "string" && item.company_title ? item.company_title : item.title,
    body: typeof item.company_body === "string" ? item.company_body : item.body,
    summary: typeof item.company_summary === "string" ? item.company_summary : item.summary,
  };
}

export function presentKnowledgeForViewer(
  items: Record<string, unknown>[],
  viewer: { userId: string; canViewStaff: boolean; ownWorkspaceIds: string[] },
) {
  return items.map((item) => applyCompanyView(item, viewer));
}
