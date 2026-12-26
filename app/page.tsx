import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, FileText, MessageCircle, Mic2, Search, Sparkles } from "lucide-react";
import { Footer } from "@/components/Footer";
import { LandingHeader } from "@/components/landing/LandingHeader";
import { redirect } from "next/navigation";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { getDatabaseSetupStatus } from "@/lib/setup/database-status";

export const dynamic = "force-dynamic";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3000";

export async function generateMetadata(): Promise<Metadata> {
  const brand = await getSiteBrand();
  return {
  title: `${brand.brandName} | 기록을 지식으로 정리합니다`,
  description: brand.seoDescription,
  alternates: { canonical: `${APP_URL}/` },
  openGraph: {
    title: `${brand.brandName} | 기록을 지식으로 정리합니다`,
    description: brand.seoDescription,
    url: `${APP_URL}/`,
    siteName: brand.brandName,
    type: "website",
  },
};
}

const homeFaq = [
  { question: "무엇을 가져오나요?", answer: "Tiro에 연결하면 음성 기록 노트를 이 사이트로 가져올 수 있습니다." },
  { question: "가져온 기록은 어떻게 되나요?", answer: "원본 노트는 그대로 두고, 지식 카드로 정리해 다시 찾아볼 수 있습니다." },
  { question: "공개는 누가 결정하나요?", answer: "로그인한 사람이 확인한 글만 공개 목록에 올립니다." },
  { question: "AI 에이전트는 무엇을 하나요?", answer: "연결한 에이전트는 내 노트와 지식을 찾을 수 있습니다. 저장이나 동기화는 승인한 뒤에만 진행됩니다." },
];


const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: homeFaq.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

const flow = [
  { number: "01", label: "가져오기", title: "기록을 모으고", text: "Tiro에 연결하면 노트를 이 사이트로 가져옵니다.", icon: Mic2 },
  { number: "02", label: "정리", title: "지식 카드로 남기고", text: "가져온 내용을 제목과 요약이 있는 지식 카드로 정리합니다.", icon: Sparkles },
  { number: "03", label: "다시 찾기", title: "필요할 때 다시 보고", text: "지식함에서 찾고, 공개한 글은 다른 사람도 볼 수 있습니다.", icon: Search },
];

const benefits = [
  { title: "원본 모으기", text: "Tiro 키를 등록하고 노트를 가져옵니다.", icon: Mic2, tone: "bg-[#fff0f3] text-[#e00b41]" },
  { title: "지식함", text: "가져온 내용을 지식 카드로 정리하고 검토합니다.", icon: Sparkles, tone: "bg-[#eef7f2] text-[#277453]" },
  { title: "에이전트 연결", text: "연결한 AI 에이전트가 내 노트와 지식을 찾을 수 있습니다.", icon: MessageCircle, tone: "bg-[#f1efff] text-[#6754b7]" },
];

export default async function Home() {
  const brand = await getSiteBrand();
  const softwareJsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: brand.brandName,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    url: `${APP_URL}/`,
    description: brand.seoDescription,
  };
  const database = await getDatabaseSetupStatus().catch(() => ({ ready: true, missing: [], unavailable: true }));
  if (database.missing.length > 0) redirect("/setup?reason=missing-tables");
  return (
    <main className="min-h-screen overflow-hidden bg-[#fbf8f3] text-[#2d2925]">
      <LandingHeader />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />

      <section className="relative mx-auto grid max-w-7xl gap-14 px-5 pb-24 pt-16 md:px-10 md:pb-32 md:pt-24 lg:grid-cols-[1.03fr_.97fr] lg:items-center">
        <div className="relative z-10">
          <p className="text-xs font-bold tracking-[0.2em] text-[#f25f5c]">{brand.brandName}</p>
          <h1 className="mt-6 max-w-3xl break-keep font-serif text-[3.4rem] leading-[1.08] tracking-[-0.06em] md:text-[5.7rem]">
            가져온 기록을
            <br />
            <span className="text-[#f25f5c]">다시 찾는 지식</span>으로 정리합니다.
          </h1>
          <p className="mt-7 max-w-xl text-lg leading-8 text-[#665d55] md:text-xl">
            Tiro 노트를 가져오고, 지식 카드로 정리하고, 공개한 글은 이 사이트에서 보여 줍니다.
          </p>
          <Link href="/login" className="mt-9 inline-flex items-center gap-3 rounded-full bg-[#f25f5c] px-7 py-4 text-sm font-bold text-white shadow-[0_12px_25px_rgba(242,95,92,0.24)] transition hover:-translate-y-0.5 hover:bg-[#dc4c49]">
            로그인하기 <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-4 text-xs text-[#9b9188]">로그인하면 내 지식 공간을 사용할 수 있습니다.</p>
        </div>
        <div className="relative mx-auto w-full max-w-[540px] lg:mt-6">
          <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full bg-[#f6d8d0] blur-[2px]" />
          <div className="absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-[#e6edcf]" />
          <div className="relative rotate-[1.5deg] rounded-[24px] border border-[#ded8d0] bg-[#fffdfa] p-5 shadow-[0_18px_50px_rgba(75,55,36,0.12)] md:p-7">
            <p className="text-[10px] font-bold tracking-[0.18em] text-[#9b9188]">{brand.brandName}</p>
            <h2 className="mt-4 font-serif text-2xl text-[#2d2925]">지식 카드</h2>
            <p className="mt-3 text-sm leading-7 text-[#62584f]">가져온 기록을 정리해 제목과 요약으로 다시 볼 수 있습니다.</p>
            <div className="mt-6 rounded-2xl bg-[#f8f3ec] p-4">
              <p className="text-[10px] font-bold tracking-[0.15em] text-[#9b6d39]">공개</p>
              <p className="mt-2 text-sm leading-6 text-[#51483f]">확인한 글만 지식 아카이브에 올립니다.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-[#e9e1d7] bg-[#f5efe7] px-5 py-16 md:px-10 md:py-20">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold tracking-[0.18em] text-[#9b6d39]">연결</p>
          <h2 className="mt-4 font-serif text-3xl tracking-[-0.04em] md:text-5xl">Tiro 기록을 가져옵니다.</h2>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-[#71675d]">
            {`${brand.brandName}에서 Tiro 노트를 가져와 지식으로 정리합니다.`}
          </p>
          <article className="mt-10 max-w-2xl rounded-[24px] border border-[#e2d6c9] bg-[#fffdfa] p-6 md:p-8">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#fff0f3] text-[#e00b41]"><Mic2 className="h-6 w-6" /></div>
            <h3 className="mt-7 font-serif text-2xl">Tiro</h3>
            <p className="mt-3 text-sm leading-7 text-[#62584f]">말한 내용을 글로 받아 적어 주는 음성 기록입니다. 연결한 뒤 노트를 이 사이트로 가져올 수 있습니다.</p>
          </article>
        </div>
      </section>

      <section id="how" className="mx-auto max-w-7xl px-5 py-20 md:px-10 md:py-28">
        <p className="text-xs font-bold tracking-[0.18em] text-[#f25f5c]">이용 순서</p>
        <h2 className="mt-4 font-serif text-4xl tracking-[-0.05em] md:text-6xl">기록에서 지식까지.</h2>
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {flow.map(({ number, label, title, text, icon: Icon }) => (
            <article key={number} className="rounded-[24px] border border-[#e2d9cf] bg-[#fffdfa] p-6 md:p-7">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[#f25f5c]">{number}</span>
                <Icon className="h-5 w-5 text-[#9b6d39]" />
              </div>
              <p className="mt-10 text-xs font-bold tracking-[0.16em] text-[#9b9188]">{label}</p>
              <h3 className="mt-3 font-serif text-2xl">{title}</h3>
              <p className="mt-4 text-sm leading-7 text-[#71675d]">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="bg-[#f5efe7] px-5 py-20 md:px-10 md:py-28">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold tracking-[0.18em] text-[#9b6d39]">할 수 있는 일</p>
          <h2 className="mt-4 max-w-2xl font-serif text-4xl tracking-[-0.05em] md:text-6xl">모으고, 정리하고, 다시 찾습니다.</h2>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {benefits.map(({ title, text, icon: Icon, tone }) => (
              <article key={title} className="rounded-[24px] border border-[#e2d6c9] bg-[#fffdfa] p-7">
                <div className={`grid h-12 w-12 place-items-center rounded-2xl ${tone}`}><Icon className="h-6 w-6" /></div>
                <h3 className="mt-8 font-serif text-2xl">{title}</h3>
                <p className="mt-4 text-sm leading-7 text-[#71675d]">{text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="cases" className="mx-auto max-w-7xl px-5 py-20 md:px-10 md:py-28">
        <div className="max-w-2xl">
          <p className="text-xs font-bold tracking-[0.18em] text-[#f25f5c]">이렇게 씁니다</p>
          <h2 className="mt-4 font-serif text-4xl tracking-[-0.05em] md:text-6xl">회의, 강의, 개인 기록.</h2>
          <p className="mt-5 text-sm leading-7 text-[#71675d]">기록의 내용은 달라도, 가져온 뒤 정리하고 다시 찾는 과정은 같습니다.</p>
        </div>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {[
            { label: "회의", title: "회의 기록", text: "회의 노트를 지식 카드로 남겨 나중에 다시 찾습니다.", icon: MessageCircle },
            { label: "강의", title: "강의 기록", text: "강의 노트를 모아 주제별로 다시 읽습니다.", icon: FileText },
            { label: "개인", title: "개인 기록", text: "나만 보는 지식과 공개한 글을 구분해 둡니다.", icon: Search },
          ].map(({ label, title, text, icon: Icon }) => (
            <article key={label} className="rounded-[26px] border border-[#e2d9cf] bg-[#fffdfa] p-6">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#fff0f3] px-3 py-1 text-xs font-semibold text-[#e00b41]">{label}</span>
                <Icon className="h-5 w-5 text-[#e00b41]" />
              </div>
              <h3 className="mt-7 font-serif text-2xl">{title}</h3>
              <p className="mt-3 text-sm leading-7 text-[#71675d]">{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-[#e9e1d7] bg-[#fffdfa] px-5 py-20 md:px-10 md:py-24">
        <div className="mx-auto max-w-7xl">
          <p className="text-xs font-bold tracking-[0.18em] text-[#9b6d39]">질문</p>
          <h2 className="mt-4 font-serif text-4xl tracking-[-0.05em] md:text-6xl">처음이라면, 이것부터 확인하세요.</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {homeFaq.map(({ question, answer }) => (
              <article key={question} className="rounded-[22px] border border-[#e2d9cf] bg-[#f8f3ec] p-6">
                <h3 className="font-serif text-xl">{question}</h3>
                <p className="mt-3 text-sm leading-7 text-[#71675d]">{answer}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#2d2925] px-5 py-20 text-white md:px-10 md:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-[.85fr_1.15fr] md:items-center">
          <div>
            <Check className="h-7 w-7 text-[#ffb9b3]" />
            <h2 className="mt-6 font-serif text-4xl leading-tight tracking-[-0.04em] md:text-5xl">원본은 그대로 둡니다.</h2>
            <p className="mt-5 max-w-xl text-sm leading-7 text-[#d8d0c8]">가져온 원본 노트는 남겨 두고, 정리한 지식과 함께 확인할 수 있습니다. 공개는 확인한 글만 합니다.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-[22px] border border-white/15 bg-white/5 p-6">
              <p className="font-serif text-xl">원본 보존</p>
              <p className="mt-2 text-sm leading-6 text-[#bdb4ab]">가져온 원문은 지식 카드와 따로 남습니다.</p>
            </div>
            <div className="rounded-[22px] border border-white/15 bg-white/5 p-6">
              <p className="font-serif text-xl">확인 후 공개</p>
              <p className="mt-2 text-sm leading-6 text-[#bdb4ab]">공개로 표시한 글만 다른 사람이 볼 수 있습니다.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-20 md:px-10 md:py-28">
        <div className="grid gap-12 md:grid-cols-[.8fr_1.2fr] md:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#f25f5c]">시작하기</p>
            <h2 className="mt-4 font-serif text-4xl tracking-[-0.05em] md:text-6xl">로그인하고<br />기록을 모아 보세요.</h2>
          </div>
          <div className="space-y-5">
            {[
              { n: "01", t: "Tiro 연결", d: "원본 모으기에서 Tiro 키를 등록하고 노트를 가져옵니다." },
              { n: "02", t: "지식 정리", d: "가져온 기록을 지식함에서 카드로 정리하고 검토합니다." },
              { n: "03", t: "에이전트 연결", d: "MCP 메뉴에서 키를 발급하면, 연결한 에이전트가 내 지식을 찾을 수 있습니다." },
            ].map((step) => (
              <div key={step.n} className="flex gap-5 border-b border-[#e8dfd5] pb-5">
                <span className="font-mono text-xs font-bold text-[#f25f5c]">{step.n}</span>
                <div>
                  <h3 className="font-serif text-xl">{step.t}</h3>
                  <p className="mt-1 text-sm leading-6 text-[#71675d]">{step.d}</p>
                </div>
              </div>
            ))}
            <Link href="/login" className="mt-5 inline-flex items-center gap-3 rounded-full bg-[#f25f5c] px-7 py-4 text-sm font-bold text-white transition hover:bg-[#dc4c49]">
              로그인하기 <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
