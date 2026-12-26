import { supabaseAdmin } from "@/lib/supabase";
import { HOME_SECTION_KEYS, homeContentSchema, type HomeContent, type HomeSectionKey } from "./content";

export type HomePost = { slug: string; title: string; excerpt: string | null; section: HomeSectionKey };

/** 저장한 적이 없거나 읽지 못하면 null. */
export async function loadHome(): Promise<HomeContent | null> {
  const { data, error } = await supabaseAdmin.from("cw_site_settings").select("home").eq("id", 1).maybeSingle();
  if (error || !data?.home) return null;
  const parsed = homeContentSchema.safeParse(data.home);
  return parsed.success ? parsed.data : null;
}

/** 공개 중이면서 홈 칸을 고른 회사 지식. 새로 공개한 것부터. */
export async function loadHomePosts(): Promise<HomePost[]> {
  const { data: items, error } = await supabaseAdmin.from("cw_knowledge_items").select("id,home_section").eq("knowledge_scope", "company").in("home_section", HOME_SECTION_KEYS).limit(200);
  if (error || !items?.length) return [];
  const sections = new Map(items.map((item) => [item.id as string, item.home_section as HomeSectionKey]));
  const { data: posts } = await supabaseAdmin.from("cw_blog_posts").select("slugid,title,excerpt,source_knowledge_item_id").in("source_knowledge_item_id", Array.from(sections.keys())).eq("status", "published").order("published_at", { ascending: false });
  return (posts || []).map((post) => ({ slug: post.slugid as string, title: post.title as string, excerpt: post.excerpt as string | null, section: sections.get(post.source_knowledge_item_id as string)! }));
}
