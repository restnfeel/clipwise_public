import { PublicNav } from "@/components/site/PublicNav";
import type { Metadata } from "next";
import { BrandMark } from "@/components/cw/BrandMark";
import Link from "next/link";
import { MoonStar } from "lucide-react";
import { PostCard } from "@/components/blog/PostCard";
import { CwThemeToggle } from "@/components/cw/CwThemeToggle";
import { Footer } from "@/components/Footer";
import { listPublishedPosts } from "@/lib/blog/workspace-archive";
import { getSiteBrand } from "@/lib/branding/site-settings";


export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteBrand();
  return {
  title: `블로그 | ${brand.brandName}`,
  description: `${brand.brandName}에서 공개한 기록과 지식을 모아 봅니다.`,
};
}

export const dynamic = "force-dynamic";

export default async function BlogPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [brand, all, { category }] = await Promise.all([getSiteBrand(), listPublishedPosts(), searchParams]);
  const categories = Array.from(new Set(all.map((post) => post.category || "기록")));
  const posts = category ? all.filter((post) => (post.category || "기록") === category) : all;
  const chip = (active: boolean) => `whitespace-nowrap rounded-full border px-4 py-2 text-sm ${active ? "border-[var(--cw-accent)] font-semibold text-[var(--cw-accent)]" : "border-[var(--cw-border)] text-[var(--cw-muted)]"}`;

  return (
    <main className="min-h-screen bg-[var(--cw-paper)] text-[var(--cw-ink)]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6 md:px-8">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold tracking-wide"><BrandMark><MoonStar className="h-5 w-5 text-[var(--cw-accent)]" /></BrandMark> {brand.brandName}</Link>
        <div className="flex items-center gap-3"><PublicNav /><CwThemeToggle /></div>
      </header>
      <section className="mx-auto max-w-5xl px-5 pb-24 pt-12 md:px-8 md:pt-20">
        <p className="text-xs font-bold uppercase tracking-[0.28em] text-[var(--cw-accent)]">{brand.brandName} · Blog</p>
        <h1 className="mt-4 font-serif text-4xl leading-tight md:text-5xl">블로그</h1>
        <p className="mt-4 max-w-xl text-sm leading-8 text-[var(--cw-muted)]">일하면서 쌓은 지식과 이야기를 나눕니다.</p>
        {categories.length > 1 ? (
          <nav aria-label="분류" className="mt-8 flex flex-wrap gap-2">
            <Link href="/blog" className={chip(!category)}>전체</Link>
            {categories.map((name) => <Link key={name} href={`/blog?category=${encodeURIComponent(name)}`} className={chip(category === name)}>{name}</Link>)}
          </nav>
        ) : null}
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post, index) => <PostCard key={post.id} post={post} featured={index === 0} />)}
        </div>
        {posts.length === 0 ? <div className="mt-10 rounded-3xl border border-dashed border-[var(--cw-border)] p-12 text-center text-sm text-[var(--cw-muted)]">아직 공개된 글이 없습니다.</div> : null}
      </section>
      <Footer />
    </main>
  );
}
