import { BLOG_POSTS_TABLE } from "@/lib/blog/constants";
import { loadMember } from "@/lib/members/active-user";
import { supabaseAdmin } from "@/lib/supabase";
import { emptyHome, homeContentSchema, type HomeSectionKey } from "./content";
import { HomeProposalError, type HomeProposal, type ProposalItem, type ProposalSource } from "./proposal-rules";
import type { ProposalStore } from "./proposal-service";

const TABLE = "cw_home_proposals";
const COLUMNS = "id,created_by,summary,items,version,created_at";

function fail(code?: string): never {
  console.error("[home-proposals] 저장소 오류", code);
  throw new HomeProposalError("STORAGE_ERROR", "홈 수정안을 처리하지 못했습니다. 데이터베이스 업데이트가 필요할 수 있습니다.", 503);
}

type Row = { id: string; created_by: string; summary: string; items: ProposalItem[]; version: number; created_at: string };
const toProposal = (row: Row): HomeProposal => ({ id: row.id, createdBy: row.created_by, summary: row.summary, items: row.items, version: row.version, createdAt: row.created_at });

/** 블로그 목록과 같은 기준: 회사 지식에서 나온 공개 글. */
async function loadSources(filter: { ids?: string[]; limit: number }): Promise<ProposalSource[]> {
  let query = supabaseAdmin.from(BLOG_POSTS_TABLE)
    .select("slugid,title,excerpt,category,content,published_at,source_knowledge_item_id")
    .eq("status", "published").not("source_knowledge_item_id", "is", null);
  if (filter.ids) query = query.in("source_knowledge_item_id", filter.ids);
  const { data: posts, error } = await query.order("published_at", { ascending: false, nullsFirst: false }).limit(filter.ids ? 200 : 500);
  if (error) fail(error.code);
  const ids = Array.from(new Set((posts || []).map((post) => post.source_knowledge_item_id as string)));
  const sections = new Map<string, HomeSectionKey | null>();
  for (let start = 0; start < ids.length; start += 100) {
    const { data, error: itemError } = await supabaseAdmin.from("cw_knowledge_items").select("id,home_section")
      .eq("knowledge_scope", "company").in("id", ids.slice(start, start + 100));
    if (itemError) fail(itemError.code);
    for (const item of data || []) sections.set(item.id as string, (item.home_section as HomeSectionKey | null) ?? null);
  }
  const seen = new Set<string>();
  const sources: ProposalSource[] = [];
  for (const post of posts || []) {
    const id = post.source_knowledge_item_id as string;
    if (!sections.has(id) || seen.has(id)) continue;
    seen.add(id);
    sources.push({
      knowledgeId: id,
      slug: post.slugid as string,
      title: post.title as string,
      excerpt: (post.excerpt as string | null) ?? null,
      category: (post.category as string | null) ?? null,
      content: (post.content as string) || "",
      publishedAt: (post.published_at as string | null) ?? null,
      homeSection: sections.get(id) ?? null,
    });
    if (sources.length >= filter.limit) break;
  }
  return sources;
}

export const proposalStore: ProposalStore = {
  async roleOf(userId) {
    const member = await loadMember(userId);
    return member?.status === "active" ? member.siteRole : null;
  },
  async loadHome() {
    const { data, error } = await supabaseAdmin.from("cw_site_settings").select("home").eq("id", 1).maybeSingle();
    if (error) fail(error.code);
    if (!data?.home) return emptyHome();
    const parsed = homeContentSchema.safeParse(data.home);
    if (!parsed.success) fail("INVALID_HOME");
    return parsed.data;
  },
  async saveHome(home, userId) {
    const { error } = await supabaseAdmin.from("cw_site_settings").upsert({ id: 1, home, updated_by: userId, updated_at: new Date().toISOString() });
    if (error) fail(error.code);
  },
  listSources: (limit) => loadSources({ limit }),
  findSources: (ids) => loadSources({ ids, limit: ids.length }),
  async loadSections(ids) {
    const { data, error } = await supabaseAdmin.from("cw_knowledge_items").select("id,home_section").in("id", ids);
    if (error) fail(error.code);
    return new Map((data || []).map((row) => [row.id as string, (row.home_section as HomeSectionKey | null) ?? null]));
  },
  async saveSection(id, section) {
    const { data, error } = await supabaseAdmin.from("cw_knowledge_items").update({ home_section: section })
      .eq("id", id).eq("knowledge_scope", "company").select("id");
    if (error) fail(error.code);
    if (!data?.length) throw new HomeProposalError("INVALID_EVIDENCE", "회사 지식이 아닌 글은 홈 칸을 바꿀 수 없습니다.", 409);
  },
  async insert({ createdBy, summary, items }) {
    const { data, error } = await supabaseAdmin.from(TABLE).insert({ created_by: createdBy, summary, items }).select(COLUMNS).single();
    if (error) fail(error.code);
    return toProposal(data as Row);
  },
  async list(limit) {
    const { data, error } = await supabaseAdmin.from(TABLE).select(COLUMNS).order("created_at", { ascending: false }).limit(limit);
    if (error) fail(error.code);
    return (data as Row[]).map(toProposal);
  },
  async get(id) {
    const { data, error } = await supabaseAdmin.from(TABLE).select(COLUMNS).eq("id", id).maybeSingle();
    if (error) fail(error.code);
    return data ? toProposal(data as Row) : null;
  },
  async update(id, version, items) {
    const { data, error } = await supabaseAdmin.from(TABLE).update({ items, version: version + 1, updated_at: new Date().toISOString() })
      .eq("id", id).eq("version", version).select(COLUMNS).maybeSingle();
    if (error) fail(error.code);
    return data ? toProposal(data as Row) : null;
  },
};
