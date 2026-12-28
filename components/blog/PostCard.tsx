import Link from "next/link";
import type { ArchivePostSummary } from "@/lib/blog/workspace-archive";

/** 분류 이름이 같으면 늘 같은 색 띠를 쓴다. */
const BANDS = [12, 18, 24, 30, 36].map((ratio) => ({ background: `color-mix(in srgb, var(--cw-accent) ${ratio}%, var(--cw-panel))` }));
const bandFor = (category: string) => BANDS[Array.from(category).reduce((sum, char) => sum + char.charCodeAt(0), 0) % BANDS.length];

export function PostCard({ post, featured = false }: { post: ArchivePostSummary; featured?: boolean }) {
  const category = post.category || "기록";
  return (
    <Link href={`/blog/${post.slugid || post.slug}`} className={`group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[var(--cw-border)] bg-[var(--cw-panel)] transition hover:-translate-y-1 hover:border-[var(--cw-accent)] ${featured ? "sm:col-span-2 lg:col-span-3" : ""}`}>
      <div style={bandFor(category)} className={`flex items-end p-5 ${featured ? "h-44 md:h-56" : "h-32"}`}>
        <span className="rounded-full bg-[var(--cw-panel)] px-3 py-1 text-xs font-semibold">{category}</span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h2 className={`break-keep font-serif leading-snug group-hover:text-[var(--cw-accent)] ${featured ? "text-2xl md:text-3xl" : "text-xl"}`}>{post.title}</h2>
        {post.excerpt ? <p className="mt-3 line-clamp-3 text-sm leading-7 text-[var(--cw-muted)]">{post.excerpt}</p> : null}
        <time className="mt-auto pt-5 text-xs text-[var(--cw-muted)]">{post.published_at ? new Date(post.published_at).toLocaleDateString("ko-KR") : "공개됨"}</time>
      </div>
    </Link>
  );
}
