import { supabaseAdmin } from "@/lib/supabase";
import { archiveStatusFor } from "@/lib/knowledge/archive/archive-server";
import { knowledgeReadAccess, siteRoleForUser } from "@/lib/knowledge/knowledge-access";
import { KNOWLEDGE_ITEM_SELECT } from "@/lib/knowledge/hub/types";
import { BlogPublishError } from "@/lib/knowledge/blog-publish-error";
import { publishKnowledgeToBlog } from "@/lib/knowledge/publish-to-blog";
import type { BlogPublishItem, BlogPublishStore } from "@/lib/knowledge/blog-publish-service";

const PAGE = 500;

async function pageKnowledge(workspaceIds: string[], includeCompany: boolean): Promise<BlogPublishItem[]> {
  if (!workspaceIds.length && !includeCompany) return [];
  const rows: BlogPublishItem[] = [];
  for (let from = 0; ; from += PAGE) {
    let request = supabaseAdmin.from("cw_knowledge_items").select(KNOWLEDGE_ITEM_SELECT).order("updated_at", { ascending: false }).range(from, from + PAGE - 1);
    if (workspaceIds.length && includeCompany) request = request.or(`workspace_id.in.(${workspaceIds.join(",")}),knowledge_scope.eq.company`);
    else if (workspaceIds.length) request = request.in("workspace_id", workspaceIds);
    else request = request.eq("knowledge_scope", "company");
    const { data, error } = await request;
    if (error) throw new BlogPublishError("STORAGE_ERROR", "지식을 읽지 못했습니다.", 500);
    const batch = (data || []) as unknown as BlogPublishItem[];
    rows.push(...batch);
    if (batch.length < PAGE) break;
  }
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (seen.has(row.id)) return false;
    seen.add(row.id);
    return true;
  });
}

export const blogPublishStore: BlogPublishStore = {
  roleOf: (userId) => siteRoleForUser(userId),
  async readItem(userId, itemId) {
    const access = await knowledgeReadAccess(userId);
    const { data, error } = await supabaseAdmin.from("cw_knowledge_items").select(KNOWLEDGE_ITEM_SELECT).eq("id", itemId).maybeSingle();
    if (error) throw new BlogPublishError("STORAGE_ERROR", "지식을 읽지 못했습니다.", 500);
    const item = data as unknown as BlogPublishItem | null;
    if (!item) return null;
    const own = access.workspaceIds.includes(item.workspace_id);
    const company = item.knowledge_scope === "company" && access.includeCompany;
    if (!own && !company) return null;
    const archive = (await archiveStatusFor([item.id])).get(item.id) || null;
    return { ...item, archive };
  },
  async setEligible(item, eligible) {
    const { data, error } = await supabaseAdmin.from("cw_knowledge_items").update({
      blog_publish_eligible: eligible,
      blog_publish_eligible_at: eligible ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq("id", item.id).eq("workspace_id", item.workspace_id).select(KNOWLEDGE_ITEM_SELECT).maybeSingle();
    if (error || !data) throw new BlogPublishError("STORAGE_ERROR", "블로그 공개 가능 표시를 저장하지 못했습니다.", 500);
    return data as unknown as BlogPublishItem;
  },
  async listReadable(userId) {
    const access = await knowledgeReadAccess(userId);
    const items = await pageKnowledge(access.workspaceIds, access.includeCompany);
    const archive = await archiveStatusFor(items.map((item) => item.id));
    return items.map((item) => ({ ...item, archive: archive.get(item.id) || null }));
  },
  publish: (userId, itemId, confirmed) => publishKnowledgeToBlog(userId, itemId, confirmed),
};
