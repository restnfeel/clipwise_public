import { PublicNav } from "@/components/site/PublicNav";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserIdFromSession } from "@/lib/auth-utils";
import { listPublishedPosts } from "@/lib/blog/workspace-archive";
import { PostCard } from "@/components/blog/PostCard";
import { ContactButtons } from "@/components/home/ContactButtons";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { emptyHome, HOME_SECTIONS, type HomeSectionKey } from "@/lib/home/content";
import { canPreviewHomeDraft } from "@/lib/home/home-access";
import { loadHome, loadHomePosts, type HomePost } from "@/lib/home/server";
import { loadMember } from "@/lib/members/active-user";
import { getDatabaseSetupStatus } from "@/lib/setup/database-status";
import { databaseEnvBroken } from "@/lib/setup/setup-status";

export const dynamic = "force-dynamic";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const [brand, home] = await Promise.all([getSiteBrand(), loadHome()]);
  const live = home?.published ? home : null;
  const title = live?.headline ? `${brand.brandName} | ${live.headline}` : brand.brandName;
  const description = live?.intro || live?.headline || brand.brandName;
  return { title, description, alternates: { canonical: `${APP_URL}/` }, openGraph: { title, description, url: `${APP_URL}/`, siteName: brand.brandName, type: "website" } };
}

const lines = (text: string) => text.split("\n").map((value) => value.trim()).filter(Boolean);

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="border-t border-[#ece5dc] px-5 py-14 md:px-10 md:py-20">
      <div className="mx-auto max-w-5xl">
        <h2 className="font-serif text-3xl tracking-[-0.03em] md:text-4xl">{title}</h2>
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

function Posts({ posts }: { posts: HomePost[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {posts.slice(0, 6).map((post) => (
        <Link key={post.slug} href={`/blog/${post.slug}`} className="rounded-2xl border border-[#e2d9cf] bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-md">
          <h3 className="break-keep font-serif text-xl">{post.title}</h3>
          {post.excerpt ? <p className="mt-3 line-clamp-3 text-sm leading-7 text-[#71675d]">{post.excerpt}</p> : null}
        </Link>
      ))}
    </div>
  );
}

export default async function Home() {
  if (databaseEnvBroken()) redirect("/setup?reason=database-config");
  const database = await getDatabaseSetupStatus().catch(() => ({ ready: true, missing: [], unavailable: true }));
  if (database.missing.length > 0) redirect("/setup?reason=missing-tables");

  const [brand, saved, allPosts, userId, published] = await Promise.all([getSiteBrand(), loadHome(), loadHomePosts(), getUserIdFromSession(), listPublishedPosts()]);
  const member = userId ? await loadMember(userId) : null;
  const editor = Boolean(member && member.status === "active" && canPreviewHomeDraft(member.siteRole));
  // 게시 전 초안은 대표와 관리자에게만 보인다.
  const show = saved && (saved.published || editor);
  const home = show ? saved : emptyHome();
  const posts = show ? allPosts : [];
  const company = home.type === "company";
  // 블로그 글은 글마다 직접 공개한 것이라 홈 설정 게시 여부와 상관없이 보인다.
  const placed = new Set(posts.map((post) => post.slug));
  const latest = published.filter((post) => !placed.has(post.slugid || "")).slice(0, 3);
  const of = (key: HomeSectionKey) => posts.filter((post) => post.section === key);
  const points = home.points.filter((point) => point.title);
  const faq = home.faq.filter((item) => item.q && item.a);
  const records = lines(home.records);
  const people = company ? lines(home.people) : [];
  const contact = { phone: home.phone, kakaoUrl: home.kakaoUrl, email: home.email };
  const hasContact = Boolean(contact.phone || contact.kakaoUrl || contact.email);
  const business = company ? [home.bizName, home.bizOwner && `대표 ${home.bizOwner}`, home.bizNumber && `사업자등록번호 ${home.bizNumber}`, home.address].filter(Boolean) : [];

  return (
    <main className="min-h-screen scroll-smooth bg-[#fbf8f3] text-[#2d2925]">
      <div className="sticky top-0 z-20">
      {/* 대표와 관리자에게만 보이는 줄. 미리보기에서 설정으로 바로 돌아간다. */}
      {editor ? (
        <p className="flex items-center justify-center gap-3 bg-[#2d2925] px-5 py-2 text-xs text-white">
          <span>{saved && !saved.published ? "초안 미리보기 (방문자에게 안 보임)" : "관리자에게만 보이는 줄"}</span>
          <Link href="/dashboard/settings" className="shrink-0 font-semibold underline">← 사이트 설정으로</Link>
        </p>
      ) : null}
      <header className="border-b border-[#ece5dc] bg-[#fbf8f3]/95 px-5 py-4 backdrop-blur md:px-10">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link href="/" className="flex min-w-0 items-center gap-2 font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {brand.logoUrl ? <img src={brand.logoUrl} alt="" className="h-8 w-8 rounded-full object-cover" /> : null}
            <span className="truncate">{brand.brandName}</span>
          </Link>
          <div className="flex shrink-0 items-center gap-6">
            <PublicNav />
            {hasContact ? <a href="#contact" className="hidden rounded-full bg-[#2d2925] px-4 py-2 text-sm font-semibold text-white sm:block">문의</a> : null}
          </div>
        </div>
      </header>
      </div>

      <section className={`mx-auto grid max-w-5xl items-center gap-10 px-5 py-16 md:px-10 md:py-24 ${home.heroImage ? "md:grid-cols-2" : ""}`}>
        <div>
          <h1 className="break-keep font-serif text-4xl leading-tight tracking-[-0.04em] md:text-6xl">{home.headline || brand.brandName}</h1>
          {home.intro ? <p className="mt-6 whitespace-pre-line break-keep text-lg leading-8 text-[#665d55]">{home.intro}</p> : null}
          {!show && latest.length === 0 ? <p className="mt-6 text-[#665d55]">홈페이지를 준비하고 있습니다.</p> : null}
          {hasContact ? <ContactButtons {...contact} /> : null}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {home.heroImage ? <img src={home.heroImage} alt="" className="max-h-[460px] w-full rounded-3xl object-cover" /> : null}
      </section>

      {points.length > 0 || of("service").length > 0 ? (
        <Section id="service" title={company ? "서비스와 제품" : "하는 일"}>
          {points.length > 0 ? <div className="grid gap-4 md:grid-cols-3">{points.map((point, index) => (
            <article key={index} className="rounded-2xl bg-[#f5efe7] p-6">
              <h3 className="break-keep font-serif text-xl">{point.title}</h3>
              <p className="mt-3 text-sm leading-7 text-[#71675d]">{point.text}</p>
            </article>
          ))}</div> : null}
          {of("service").length > 0 ? <div className="mt-4"><Posts posts={of("service")} /></div> : null}
        </Section>
      ) : null}

      {records.length > 0 || of("case").length > 0 ? (
        <Section id="case" title={company ? "고객 사례와 연혁" : "후기와 작업"}>
          {records.length > 0 ? <ul className="mb-6 space-y-3">{records.map((record, index) => <li key={index} className="border-l-2 border-[#c9b9a6] pl-4 leading-7">{record}</li>)}</ul> : null}
          {of("case").length > 0 ? <Posts posts={of("case")} /> : null}
        </Section>
      ) : null}

      {HOME_SECTIONS.filter((section) => (section.key === "know" || section.key === "news") && of(section.key).length > 0).map((section) => (
        <Section key={section.key} id={section.key} title={section.heading}><Posts posts={of(section.key)} /></Section>
      ))}

      {latest.length > 0 ? (
        <Section id="blog" title="블로그">
          <div className="grid gap-5 [--cw-border:#e2d9cf] [--cw-muted:#71675d] [--cw-panel:#ffffff] sm:grid-cols-2 lg:grid-cols-3">{latest.map((post) => <PostCard key={post.id} post={post} />)}</div>
          <Link href="/blog" className="mt-6 inline-block text-sm font-semibold underline">블로그 글 모두 보기</Link>
        </Section>
      ) : null}

      {home.about || people.length > 0 ? (
        <Section id="about" title={company ? "회사 소개" : "소개"}>
          {home.about ? <p className="max-w-3xl whitespace-pre-line leading-8 text-[#51483f]">{home.about}</p> : null}
          {people.length > 0 ? <ul className="mt-6 flex flex-wrap gap-3">{people.map((person, index) => <li key={index} className="rounded-full bg-[#f5efe7] px-4 py-2 text-sm">{person}</li>)}</ul> : null}
        </Section>
      ) : null}

      {faq.length > 0 || of("faq").length > 0 ? (
        <Section id="faq" title="자주 묻는 것">
          <div className="space-y-3">{faq.map((item, index) => (
            <details key={index} className="rounded-2xl border border-[#e2d9cf] bg-white p-5">
              <summary className="cursor-pointer font-semibold">{item.q}</summary>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#71675d]">{item.a}</p>
            </details>
          ))}</div>
          {of("faq").length > 0 ? <div className="mt-4"><Posts posts={of("faq")} /></div> : null}
        </Section>
      ) : null}

      {hasContact ? (
        <section id="contact" className="bg-[#2d2925] px-5 py-16 text-white md:px-10">
          <div className="mx-auto max-w-5xl">
            <h2 className="font-serif text-3xl">문의</h2>
            <ContactButtons {...contact} dark />
          </div>
        </section>
      ) : null}

      <footer className="border-t border-[#ece5dc] px-5 py-8 text-xs text-[#857b72] md:px-10">
        <div className="mx-auto max-w-5xl space-y-3">
          <p className="font-semibold">{brand.brandName}</p>
          {business.length > 0 ? <p className="leading-6">{business.join(" · ")}</p> : null}
          <p className="flex gap-4"><Link href="/terms">이용약관</Link><Link href="/privacy">개인정보 처리방침</Link></p>
        </div>
      </footer>
    </main>
  );
}
