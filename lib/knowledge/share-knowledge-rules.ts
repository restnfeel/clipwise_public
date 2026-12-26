import { canViewStaffWorkKnowledge } from "./work-knowledge";

export function canApproveCompanyShare(role: string | null): boolean {
  return canViewStaffWorkKnowledge(role);
}

export function canPublishOwnKnowledgeDirectly(role: string | null): boolean {
  return canViewStaffWorkKnowledge(role);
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
