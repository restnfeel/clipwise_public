import { BLOG_POSTS_TABLE } from "@/lib/blog/constants";
import { supabaseAdmin } from "@/lib/supabase";

export type ArchivePostSummary = {
  id: string;
  title: string;
  slug: string | null;
  slugid: string | null;
  excerpt: string | null;
  category: string | null;
  published_at: string | null;
};

export type PublishedPost = ArchivePostSummary & {
  title: string;
  published_at: string;
  content: string;
  created_at: string;
  updated_at: string;
  videos: { id: string; video_id: string; video_title: string; video_url: string; thumbnail_url: string }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 다른 서비스와 데이터베이스를 함께 써도, 회사 지식에서 나온 글만 공개한다. */
async function companyOnly<T extends { source_knowledge_item_id?: unknown }>(rows: T[]): Promise<T[]> {
  const ids = Array.from(new Set(rows.map((row) => row.source_knowledge_item_id).filter((id): id is string => typeof id === "string")));
  const allowed = new Set<string>();
  for (let start = 0; start < ids.length; start += 100) {
    const { data, error } = await supabaseAdmin.from("cw_knowledge_items").select("id").eq("knowledge_scope", "company").in("id", ids.slice(start, start + 100));
    if (error) { console.error("[workspace-archive] 공개 범위 확인 실패", error.code); return []; }
    for (const item of data || []) allowed.add(item.id as string);
  }
  return rows.filter((row) => allowed.has(row.source_knowledge_item_id as string));
}

/** 공개 중인 회사 글. 새로 공개한 것부터. */
export async function listPublishedPosts(): Promise<ArchivePostSummary[]> {
  const { data, error } = await supabaseAdmin.from(BLOG_POSTS_TABLE)
    .select("id, title, slug, slugid, excerpt, category, published_at, source_knowledge_item_id")
    .eq("status", "published").not("source_knowledge_item_id", "is", null)
    .order("published_at", { ascending: false, nullsFirst: false }).limit(500);
  if (error) { console.error("[blog] 글 목록 실패", error.code); return []; }
  return (await companyOnly(data || [])).map(({ source_knowledge_item_id: _source, ...post }) => post) as ArchivePostSummary[];
}

export async function getPublishedPost(slugid: string): Promise<PublishedPost | null> {
  const value = decodeURIComponent(slugid);
  if (!value || value.length > 200) return null;
  const { data, error } = await supabaseAdmin.from(BLOG_POSTS_TABLE)
    .select("id,title,slug,slugid,content,excerpt,category,published_at,created_at,updated_at,source_knowledge_item_id")
    .eq("status", "published").eq("slugid", value).maybeSingle();
  if (error || !data || !(await companyOnly([data])).length) return null;
  return { ...(data as Omit<PublishedPost, "videos">), published_at: String(data.published_at || data.created_at), videos: [] };
}

