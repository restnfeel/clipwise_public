import { supabaseAdmin } from "@/lib/supabase";
import { archiveStatusFor, publishToArchive, unpublishFromArchive } from "@/lib/knowledge/archive/archive-server";
import { knowledgeReadAccess, siteRoleForUser } from "@/lib/knowledge/knowledge-access";
import { workspaceIdsForUser } from "@/lib/connector/workspace-scope";
import { canApproveCompanyShare, canPublishOwnKnowledgeDirectly, SHARE_BLOG_CONFIRM, shareNeedsBlogConfirm, shareWouldPublishLeftoverBlog } from "@/lib/knowledge/share-knowledge-rules";

export { canApproveCompanyShare, canPublishOwnKnowledgeDirectly, applyCompanyView, presentKnowledgeForViewer, SHARE_BLOG_CONFIRM } from "@/lib/knowledge/share-knowledge-rules";

export class ShareKnowledgeError extends Error {
  constructor(public code: string, message: string, public status = 400) { super(message); }
}

type KnowledgeRow = {
  id: string;
  workspace_id: string;
  created_by: string | null;
  title: string;
  body: string;
  summary: string | null;
  knowledge_scope: string;
  share_status: string;
  company_title: string | null;
  company_body: string | null;
  company_summary: string | null;
};

const ITEM_SELECT = "id,workspace_id,created_by,title,body,summary,knowledge_scope,share_status,company_title,company_body,company_summary";

async function loadItem(itemId: string): Promise<KnowledgeRow> {
  const { data, error } = await supabaseAdmin.from("cw_knowledge_items").select(ITEM_SELECT).eq("id", itemId).maybeSingle();
  if (error || !data) throw new ShareKnowledgeError("NOT_FOUND", "지식을 찾을 수 없습니다.", 404);
  return data as KnowledgeRow;
}

async function assertOwnItem(userId: string, item: KnowledgeRow) {
  const ownIds = await workspaceIdsForUser(userId);
  if (!ownIds.includes(item.workspace_id)) throw new ShareKnowledgeError("NOT_FOUND", "지식을 찾을 수 없습니다.", 404);
}

async function archiveStatusOf(itemId: string) {
  return (await archiveStatusFor([itemId])).get(itemId)?.status || null;
}

async function assertShareBlogConfirm(item: KnowledgeRow, confirmed: boolean) {
  if (shareNeedsBlogConfirm(item.knowledge_scope, await archiveStatusOf(item.id), confirmed)) {
    throw new ShareKnowledgeError("CONFIRM_REQUIRED", `${SHARE_BLOG_CONFIRM}. 확인한 뒤에 진행해 주세요.`, 400);
  }
}

function snapshotFrom(item: KnowledgeRow) {
  return {
    knowledge_scope: "company",
    share_status: "approved",
    share_reject_reason: null,
    company_title: item.title,
    company_body: item.body,
    company_summary: item.summary,
    updated_at: new Date().toISOString(),
  };
}

export async function requestOrPublishCompanyShare(userId: string, itemId: string, publishToBlog = false, confirmedBlog = false) {
  const role = await siteRoleForUser(userId);
  const item = await loadItem(itemId);
  await assertOwnItem(userId, item);
  if (item.share_status === "pending") throw new ShareKnowledgeError("CONFLICT", "이미 승인 대기 중인 지식입니다.", 409);
  if (item.knowledge_scope === "company" && item.share_status === "approved") {
    throw new ShareKnowledgeError("CONFLICT", "이미 회사 지식입니다. 내용을 고치면 다시 승인 요청이 됩니다.", 409);
  }
  if (canPublishOwnKnowledgeDirectly(role)) {
    if (publishToBlog) throw new ShareKnowledgeError("FORBIDDEN", "대표와 관리자는 공개 요청 대신 블로그에 공개합니다.", 403);
    await assertShareBlogConfirm(item, confirmedBlog);
    const { error } = await supabaseAdmin.from("cw_knowledge_items").update(snapshotFrom(item)).eq("id", item.id);
    if (error) throw new ShareKnowledgeError("STORAGE_ERROR", "회사 지식으로 올리지 못했습니다.", 503);
    return { status: "approved" as const, direct: true };
  }
  if (!publishToBlog) await assertShareBlogConfirm(item, confirmedBlog);
  const { error: requestError } = await supabaseAdmin.from("cw_knowledge_share_requests").insert({
    knowledge_item_id: item.id,
    requested_by: userId,
    status: "pending",
    ...(publishToBlog ? { publish_to_blog: true } : {}),
  });
  if (requestError) throw new ShareKnowledgeError("STORAGE_ERROR", publishToBlog ? "공개 요청을 저장하지 못했습니다. 데이터베이스 업데이트가 필요합니다." : "공유 요청을 저장하지 못했습니다.", 503);
  const { error } = await supabaseAdmin.from("cw_knowledge_items").update({
    share_status: "pending",
    share_reject_reason: null,
    updated_at: new Date().toISOString(),
  }).eq("id", item.id);
  if (error) throw new ShareKnowledgeError("STORAGE_ERROR", "공유 요청을 저장하지 못했습니다.", 503);
  return { status: "pending" as const, direct: false };
}

export async function listShareRequests(userId: string) {
  const role = await siteRoleForUser(userId);
  const columns = "id,knowledge_item_id,requested_by,status,reject_reason,created_at,reviewed_at,publish_to_blog";
  const fallback = "id,knowledge_item_id,requested_by,status,reject_reason,created_at,reviewed_at";
  if (canApproveCompanyShare(role)) {
    const first = await supabaseAdmin.from("cw_knowledge_share_requests").select(columns).eq("status", "pending").order("created_at", { ascending: false });
    const second = first.error?.code === "42703" || first.error?.code === "PGRST204"
      ? await supabaseAdmin.from("cw_knowledge_share_requests").select(fallback).eq("status", "pending").order("created_at", { ascending: false })
      : first;
    if (second.error) throw new ShareKnowledgeError("STORAGE_ERROR", "공유 요청을 읽지 못했습니다.", 503);
    return attachShareDetails((second.data || []) as ShareRow[]);
  }
  const first = await supabaseAdmin.from("cw_knowledge_share_requests").select(columns).eq("requested_by", userId).order("created_at", { ascending: false }).limit(50);
  const second = first.error?.code === "42703" || first.error?.code === "PGRST204"
    ? await supabaseAdmin.from("cw_knowledge_share_requests").select(fallback).eq("requested_by", userId).order("created_at", { ascending: false }).limit(50)
    : first;
  if (second.error) throw new ShareKnowledgeError("STORAGE_ERROR", "공유 요청을 읽지 못했습니다.", 503);
  return attachShareDetails((second.data || []) as ShareRow[]);
}

type ShareRow = { id: string; knowledge_item_id: string; requested_by: string; status: string; reject_reason: string | null; created_at: string; reviewed_at: string | null; publish_to_blog?: boolean | null };

async function attachShareDetails(rows: ShareRow[]) {
  const itemIds = Array.from(new Set(rows.map((row) => row.knowledge_item_id)));
  const userIds = Array.from(new Set(rows.map((row) => row.requested_by)));
  const [{ data: items }, { data: users }] = await Promise.all([
    itemIds.length ? supabaseAdmin.from("cw_knowledge_items").select("id,title,body,summary,share_status,knowledge_scope").in("id", itemIds) : Promise.resolve({ data: [] }),
    userIds.length ? supabaseAdmin.from("users").select("id,name").in("id", userIds) : Promise.resolve({ data: [] }),
  ]);
  const itemMap = new Map((items || []).map((item) => [item.id, item]));
  const userMap = new Map((users || []).map((user) => [user.id, user.name || "구성원"]));
  const archives = await archiveStatusFor(itemIds);
  return rows.map((row) => {
    const item = itemMap.get(row.knowledge_item_id);
    return {
      id: row.id,
      itemId: row.knowledge_item_id,
      title: item?.title || "지식",
      body: item?.body || "",
      status: row.status,
      rejectReason: row.reject_reason,
      requesterName: userMap.get(row.requested_by) || "구성원",
      createdAt: row.created_at,
      publishToBlog: row.publish_to_blog === true,
      blogLeftover: shareWouldPublishLeftoverBlog(item?.knowledge_scope, archives.get(row.knowledge_item_id)?.status),
    };
  });
}

export async function reviewShareRequest(userId: string, requestId: string, decision: "approved" | "rejected", rejectReason?: string, confirmedBlog = false) {
  const role = await siteRoleForUser(userId);
  if (!canApproveCompanyShare(role)) throw new ShareKnowledgeError("FORBIDDEN", "공유 요청을 승인하거나 반려할 수 없습니다.", 403);
  let { data: request, error: requestReadError } = await supabaseAdmin.from("cw_knowledge_share_requests").select("id,knowledge_item_id,status,publish_to_blog").eq("id", requestId).maybeSingle();
  if (requestReadError?.code === "42703" || requestReadError?.code === "PGRST204") {
    ({ data: request, error: requestReadError } = await supabaseAdmin.from("cw_knowledge_share_requests").select("id,knowledge_item_id,status").eq("id", requestId).maybeSingle());
  }
  if (!request || request.status !== "pending") throw new ShareKnowledgeError("NOT_FOUND", "대기 중인 공유 요청을 찾을 수 없습니다.", 404);
  const item = await loadItem(request.knowledge_item_id);
  const now = new Date().toISOString();
  const publishToBlog = (request as { publish_to_blog?: boolean | null }).publish_to_blog === true;
  if (decision === "approved" && !publishToBlog) await assertShareBlogConfirm(item, confirmedBlog);
  if (decision === "rejected") {
    const reason = rejectReason?.trim() || "";
    if (!reason) throw new ShareKnowledgeError("INVALID_INPUT", "반려 사유를 입력하세요.");
    const { error } = await supabaseAdmin.from("cw_knowledge_share_requests").update({ status: "rejected", reject_reason: reason, reviewed_by: userId, reviewed_at: now }).eq("id", request.id);
    if (error) throw new ShareKnowledgeError("STORAGE_ERROR", "공유 요청을 반려하지 못했습니다.", 503);
    const nextStatus = item.knowledge_scope === "company" ? "approved" : "rejected";
    await supabaseAdmin.from("cw_knowledge_items").update({ share_status: nextStatus, share_reject_reason: reason, updated_at: now }).eq("id", item.id);
    return { status: "rejected" as const };
  }
  const { error } = await supabaseAdmin.from("cw_knowledge_share_requests").update({ status: "approved", reviewed_by: userId, reviewed_at: now }).eq("id", request.id);
  if (error) throw new ShareKnowledgeError("STORAGE_ERROR", "공유 요청을 승인하지 못했습니다.", 503);
  const { error: itemError } = await supabaseAdmin.from("cw_knowledge_items").update(snapshotFrom(item)).eq("id", item.id);
  if (itemError) throw new ShareKnowledgeError("STORAGE_ERROR", "회사 지식으로 올리지 못했습니다.", 503);
  if (!publishToBlog) return { status: "approved" as const, blog: false };
  const { error: statusError } = await supabaseAdmin.from("cw_knowledge_items").update({ status: "published", visibility: "workspace", updated_at: now }).eq("id", item.id);
  if (statusError) throw new ShareKnowledgeError("PARTIAL", "회사 지식까지 됐습니다. 에이전트 공유에서 멈췄습니다.", 503);
  try {
    const access = await knowledgeReadAccess(userId);
    await publishToArchive(item.id, access.workspaceIds, userId);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "블로그에 공개하지 못했습니다.";
    throw new ShareKnowledgeError("PARTIAL", `회사 지식과 에이전트 공유까지 됐습니다. ${reason}`, 503);
  }
  return { status: "approved" as const, blog: true };
}

export async function removeFromCompanyKnowledge(userId: string, itemId: string) {
  const role = await siteRoleForUser(userId);
  if (!canApproveCompanyShare(role)) throw new ShareKnowledgeError("FORBIDDEN", "회사 지식에서 뺄 수 없습니다.", 403);
  const item = await loadItem(itemId);
  if (item.knowledge_scope !== "company") throw new ShareKnowledgeError("CONFLICT", "회사 지식이 아닙니다.", 409);
  try { await unpublishFromArchive([item.id]); }
  catch { throw new ShareKnowledgeError("STORAGE_ERROR", "홍보 홈 게시를 내리지 못해 회사 지식에서 빼지 못했습니다.", 500); }
  const updates: Record<string, unknown> = {
    knowledge_scope: "personal",
    share_status: "none",
    share_reject_reason: null,
    company_title: null,
    company_body: null,
    company_summary: null,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabaseAdmin.from("cw_knowledge_items").update({ ...updates, home_section: null }).eq("id", item.id);
  if (error) {
    const retry = await supabaseAdmin.from("cw_knowledge_items").update(updates).eq("id", item.id);
    if (retry.error) throw new ShareKnowledgeError("STORAGE_ERROR", "회사 지식에서 빼지 못했습니다.", 503);
  }
  return { removed: true };
}

export async function markCompanyKnowledgeEdited(itemId: string, actorUserId: string) {
  const item = await loadItem(itemId);
  if (item.knowledge_scope !== "company") return;
  const contentChanged = item.title !== item.company_title || item.body !== item.company_body || item.summary !== item.company_summary;
  if (!contentChanged) return;
  const role = await siteRoleForUser(actorUserId);
  if (canPublishOwnKnowledgeDirectly(role) && item.created_by === actorUserId) {
    await supabaseAdmin.from("cw_knowledge_items").update(snapshotFrom(item)).eq("id", item.id);
    return;
  }
  if (item.share_status === "pending") return;
  const { error } = await supabaseAdmin.from("cw_knowledge_share_requests").insert({ knowledge_item_id: item.id, requested_by: actorUserId, status: "pending" });
  if (error) throw new ShareKnowledgeError("STORAGE_ERROR", "다시 승인 요청을 저장하지 못했습니다.", 503);
  await supabaseAdmin.from("cw_knowledge_items").update({ share_status: "pending", share_reject_reason: null, updated_at: new Date().toISOString() }).eq("id", item.id);
}

export function shareErrorResponse(error: unknown) {
  if (error instanceof ShareKnowledgeError) return { error: error.message, code: error.code, status: error.status };
  return { error: "공유 요청을 처리하지 못했습니다.", code: "STORAGE_ERROR", status: 503 };
}
