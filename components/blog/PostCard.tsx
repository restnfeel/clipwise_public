import Link from "next/link";
import type { ArchivePostSummary } from "@/lib/blog/workspace-archive";
import { PostCover } from "./PostCover";

type PostCardProps = { post: ArchivePostSummary; featured?: boolean; imageUrl?: string | null };

export function PostCard({ post, featured = false, imageUrl }: PostCardProps) {
  const category = post.category || "기록";
  return (
    <Link href={`/blog/${post.slugid || post.slug}`} className={`group flex min-w-0 flex-col overflow-hidden rounded-3xl border border-[var(--cw-border)] bg-[var(--cw-panel)] transition hover:-translate-y-1 hover:border-[var(--cw-accent)] ${featured ? "sm:col-span-2 lg:col-span-3" : ""}`}>
      {imageUrl ? (
        <div className={`relative ${featured ? "h-44 md:h-56" : "h-32"}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          <span className="absolute bottom-5 left-5 rounded-full bg-[var(--cw-panel)] px-3 py-1 text-xs font-semibold">{category}</span>
        </div>
      ) : (
        <PostCover seed={post.id} title={post.title} category={category} featured={featured} />
      )}
      <div className="flex flex-1 flex-col p-6">
        {imageUrl ? <h2 className={`mb-3 break-keep font-serif leading-snug group-hover:text-[var(--cw-accent)] ${featured ? "text-2xl md:text-3xl" : "text-xl"}`}>{post.title}</h2> : null}
        {post.excerpt ? <p className="mb-5 line-clamp-3 text-sm leading-7 text-[var(--cw-muted)]">{post.excerpt}</p> : null}
        <time className="mt-auto text-xs text-[var(--cw-muted)]">{post.published_at ? new Date(post.published_at).toLocaleDateString("ko-KR") : "공개됨"}</time>
      </div>
    </Link>
  );
}
