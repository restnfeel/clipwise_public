import { supabaseAdmin } from "@/lib/supabase";
import { ensurePersonalWorkspace } from "@/lib/connector/workspace-scope";
import { scheduleKnowledgeEnrich } from "@/lib/knowledge/hub/enrich-server";
import { looksLikeSecret, SECRET_SAVE_WARNING, isWorkKnowledgeType, type WorkKnowledgeType } from "@/lib/knowledge/work-knowledge";

export class KnowledgeWriteError extends Error {
  constructor(public code: string, message: string, public status = 400) { super(message); }
}

export async function createWorkKnowledge(input: {
  userId: string;
  title: string;
  body: string;
  summary?: string;
  type?: string;
  source: "web" | "mcp";
  acknowledgeSecret?: boolean;
}) {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title || !body) throw new KnowledgeWriteError("INVALID_INPUT", "제목과 내용이 필요합니다.");
  if (title.length > 300) throw new KnowledgeWriteError("INVALID_INPUT", "제목은 300자 이내로 입력하세요.");
  const type: WorkKnowledgeType = isWorkKnowledgeType(input.type) ? input.type : "document";
  if (!input.acknowledgeSecret && looksLikeSecret(`${title}\n${body}\n${input.summary || ""}`)) {
    throw new KnowledgeWriteError("SECRET_WARNING", SECRET_SAVE_WARNING, 409);
  }
  const workspaceId = await ensurePersonalWorkspace(input.userId);
  const { data, error } = await supabaseAdmin.from("cw_knowledge_items").insert({
    workspace_id: workspaceId,
    source_system: input.source,
    source_id: `${input.source}:${crypto.randomUUID()}`,
    type,
    title,
    body,
    summary: input.summary?.trim() || null,
    status: "draft",
    visibility: "private",
    knowledge_scope: "personal",
    created_by: input.userId,
  }).select("id,title,status,type,source_system,created_at").single();
  if (error || !data) throw new KnowledgeWriteError("STORAGE_ERROR", "업무 지식을 저장하지 못했습니다.", 503);
  await supabaseAdmin.from("cw_knowledge_item_events").insert({
    workspace_id: workspaceId,
    knowledge_item_id: data.id,
    action: "create",
    actor_user_id: input.userId,
    source: input.source,
    to_status: "draft",
  });
  scheduleKnowledgeEnrich(workspaceId, data.id);
  return data;
}

export async function attachKnowledgeAuthors(items: Record<string, unknown>[], canViewStaff: boolean): Promise<Record<string, unknown>[]> {
  if (!canViewStaff || !items.length) return items;
  const ids = Array.from(new Set(items.map((item) => item.created_by).filter((value): value is string => typeof value === "string")));
  if (!ids.length) return items;
  const { data } = await supabaseAdmin.from("users").select("id,name").in("id", ids);
  const names = new Map((data || []).map((row) => [row.id, row.name || "구성원"]));
  return items.map((item) => ({ ...item, authorName: typeof item.created_by === "string" ? names.get(item.created_by) : undefined }));
}
