import { supabaseAdmin } from "@/lib/supabase";
import { workspaceIdsForUser } from "@/lib/connector/workspace-scope";
import { ArchiveError, publishToArchive, readArchiveItem } from "@/lib/knowledge/archive/archive-server";
import { knowledgeReadAccess, siteRoleForUser } from "@/lib/knowledge/knowledge-access";
import { canPublishOwnKnowledgeDirectly } from "@/lib/knowledge/share-knowledge-rules";

export class BlogPublishError extends Error {
  constructor(public code: string, message: string, public status: number, public completed: string[] = []) {
    super(message);
  }
}

type Item = {
  id: string;
  workspace_id: string;
  status: string;
  title: string;
  body: string;
  summary: string | null;
  knowledge_scope?: string;
};

function stopped(completed: string[], next: string, cause: unknown) {
  const done = completed.length ? `${completed.join(", ")}까지 됐습니다. ` : "";
  const reason = cause instanceof Error ? cause.message : `${next}에서 멈췄습니다.`;
  return new BlogPublishError("PARTIAL", `${done}${reason}`, cause instanceof ArchiveError ? cause.status : 500, completed);
}

async function setStatus(item: Item, status: "reviewed" | "published") {
  const { error } = await supabaseAdmin.from("cw_knowledge_items").update({
    status,
    visibility: status === "published" ? "workspace" : "private",
    updated_at: new Date().toISOString(),
  }).eq("id", item.id).eq("workspace_id", item.workspace_id);
  if (error) throw new Error(status === "reviewed" ? "검토 완료로 바꾸지 못했습니다." : "에이전트 공유로 바꾸지 못했습니다.");
  item.status = status;
}

async function makeCompany(item: Item) {
  const { error } = await supabaseAdmin.from("cw_knowledge_items").update({
    knowledge_scope: "company",
    share_status: "approved",
    share_reject_reason: null,
    company_title: item.title,
    company_body: item.body,
    company_summary: item.summary,
    updated_at: new Date().toISOString(),
  }).eq("id", item.id).eq("workspace_id", item.workspace_id);
  if (error) throw new Error("회사 지식으로 올리지 못했습니다.");
  item.knowledge_scope = "company";
}

/** 대표·관리자가 확인한 뒤 검토·공유·회사 지식·블로그 공개를 순서대로 처리한다. */
export async function publishKnowledgeToBlog(userId: string, itemId: string, confirmed: boolean) {
  if (!confirmed) throw new BlogPublishError("CONFIRM_REQUIRED", "블로그 공개 전에 확인이 필요합니다.", 400);
  const role = await siteRoleForUser(userId);
  if (!canPublishOwnKnowledgeDirectly(role)) throw new BlogPublishError("FORBIDDEN", "블로그 공개는 대표와 관리자만 합니다.", 403);
  const access = await knowledgeReadAccess(userId);
  const ownIds = await workspaceIdsForUser(userId);
  const item = await readArchiveItem(itemId, access.workspaceIds) as unknown as Item;
  const owned = ownIds.includes(item.workspace_id);
  if (!owned && item.knowledge_scope !== "company") {
    throw new BlogPublishError("FORBIDDEN", "구성원 지식은 공개 요청을 승인한 뒤에만 블로그에 공개합니다.", 403);
  }
  const completed: string[] = [];
  try {
    if (owned && item.status === "draft") {
      await setStatus(item, "reviewed");
      completed.push("검토 완료");
    }
    if (owned && item.status !== "published") {
      await setStatus(item, "published");
      completed.push("에이전트 공유");
    }
    if (owned && item.knowledge_scope !== "company") {
      await makeCompany(item);
      completed.push("회사 지식");
    }
    if (item.status !== "published") throw new ArchiveError("NOT_PUBLISHED", "공유됨 상태인 지식만 블로그에 공개할 수 있습니다.", 409);
    if (item.knowledge_scope !== "company") throw new ArchiveError("NOT_COMPANY", "회사 지식만 블로그에 공개할 수 있습니다.", 409);
    const archive = await publishToArchive(itemId, access.workspaceIds, userId);
    completed.push("블로그 공개");
    return { archive, completed };
  } catch (error) {
    if (error instanceof BlogPublishError) throw error;
    throw stopped(completed, "블로그 공개", error);
  }
}

export function blogPublishErrorResponse(error: unknown) {
  if (error instanceof BlogPublishError) return { error: error.message, code: error.code, status: error.status, completed: error.completed };
  if (error instanceof ArchiveError) return { error: error.message, code: error.code, status: error.status, completed: [] as string[] };
  return { error: "블로그에 공개하지 못했습니다.", code: "STORAGE_ERROR", status: 500, completed: [] as string[] };
}
