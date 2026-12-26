export const WORK_KNOWLEDGE_TYPES = ["meeting", "decision", "todo", "knowhow", "document"] as const;
export type WorkKnowledgeType = (typeof WORK_KNOWLEDGE_TYPES)[number];

export const WORK_KNOWLEDGE_TYPE_LABEL: Record<WorkKnowledgeType, string> = {
  meeting: "회의",
  decision: "결정",
  todo: "할 일",
  knowhow: "노하우",
  document: "기록",
};

export const KNOWLEDGE_SEARCH_MISS = "찾는 내용이 없습니다.";
export const SECRET_SAVE_WARNING = "비밀번호나 키로 보이는 내용이 있습니다. 회사 업무 지식만 저장하세요.";

export function canViewStaffWorkKnowledge(role: string | null): boolean {
  return role === "representative" || role === "admin";
}

export function knowledgeItemReadable(
  item: { workspace_id?: unknown; knowledge_scope?: unknown },
  access: { workspaceIds: string[]; includeCompany: boolean },
): boolean {
  if (item.knowledge_scope === "company" && access.includeCompany) return true;
  return typeof item.workspace_id === "string" && access.workspaceIds.includes(item.workspace_id);
}

export function isWorkKnowledgeType(value: unknown): value is WorkKnowledgeType {
  return typeof value === "string" && (WORK_KNOWLEDGE_TYPES as readonly string[]).includes(value);
}

export function looksLikeSecret(text: string): boolean {
  const value = text.trim();
  if (!value) return false;
  return /(password|passwd|api[_-]?key|secret|token|비밀번호|인증키)\s*[:=]\s*\S{6,}/i.test(value)
    || /\b(sk-[A-Za-z0-9]{16,}|cw_mcp_[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,})\b/.test(value)
    || /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(value);
}

export function knowledgeSourceLabel(sourceSystem: string | null | undefined): string {
  if (sourceSystem === "mcp") return "에이전트";
  if (sourceSystem === "tiro") return "회의록";
  return "웹";
}

export function presentKnowledgeHit(item: Record<string, unknown>) {
  const body = typeof item.body === "string" ? item.body : "";
  const summary = typeof item.summary === "string" ? item.summary : "";
  return {
    id: item.id,
    title: item.title,
    content: summary || body,
    source: knowledgeSourceLabel(typeof item.source_system === "string" ? item.source_system : null),
    type: item.type,
    status: item.status,
    knowledgeScope: item.knowledge_scope === "company" ? "company" : "personal",
    authorName: typeof item.authorName === "string" ? item.authorName : undefined,
    updatedAt: item.updated_at,
  };
}

export function searchKnowledgeResult(query: string | undefined, items: Record<string, unknown>[]) {
  if (query?.trim() && items.length === 0) {
    return { items: [], message: KNOWLEDGE_SEARCH_MISS };
  }
  return { items: items.map(presentKnowledgeHit) };
}
