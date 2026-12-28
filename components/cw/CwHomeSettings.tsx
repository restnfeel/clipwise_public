"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { notice } from "@/lib/notice";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { HomeProposals } from "@/components/home/HomeProposals";
import { hasHomeContact } from "@/lib/home/home-access";
import type { HomeContent } from "@/lib/home/content";

/** 고른 사진을 1200px 안쪽의 JPG 로 줄인다. */
async function toPhotoDataUrl(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

const input = "mt-2 w-full border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 py-3 text-base font-normal text-[var(--cw-ink)]";
const box = "space-y-4 border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5 md:p-8";

const WORDS = {
  personal: { headline: "한 줄 소개", intro: "어떤 일을 하는지", photo: "대표 사진", points: "내세우고 싶은 강점", records: "후기·작업물", about: "나의 이야기", faq: "이용 방법 질문" },
  company: { headline: "우리 회사가 해결하는 일", intro: "회사 한두 문장 설명", photo: "대표 이미지", points: "주요 서비스·제품", records: "고객 사례·연혁", about: "회사 소개", faq: "도입·견적 절차 질문" },
};

export function CwHomeSettings() {
  const router = useRouter();
  const [home, setHome] = useState<HomeContent | null>(null);
  const [savedHome, setSavedHome] = useState<HomeContent | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [denied, setDenied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);

  const load = () => {
    void fetch("/api/site-home", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 403) {
          setDenied(true);
          return;
        }
        if (!response.ok) throw new Error();
        const body = await response.json();
        setHome(body.home);
        setSavedHome(body.home);
        setCanPublish(Boolean(body.canPublish));
      })
      .catch(() => notice.error("첫 화면 내용을 읽지 못했습니다."));
  };

  useEffect(() => { load(); }, []);

  if (denied) return <p className="mt-10 text-sm text-[var(--cw-muted)]">홍보 홈은 대표와 관리자만 편집할 수 있습니다.</p>;
  if (!home) return null;
  const words = WORDS[home.type];
  const dirty = JSON.stringify(home) !== JSON.stringify(savedHome);
  const set = <K extends keyof HomeContent>(key: K, value: HomeContent[K]) => setHome({ ...home, [key]: value });
  const point = (index: number) => home.points[index] ?? { title: "", text: "" };
  const faq = (index: number) => home.faq[index] ?? { q: "", a: "" };
  const setPoint = (index: number, patch: Partial<HomeContent["points"][number]>) => set("points", [0, 1, 2].map((i) => (i === index ? { ...point(i), ...patch } : point(i))));
  const setFaq = (index: number, patch: Partial<HomeContent["faq"][number]>) => set("faq", [0, 1, 2, 3, 4].map((i) => (i === index ? { ...faq(i), ...patch } : faq(i))));

  const field = (label: string, key: "headline" | "intro" | "records" | "about" | "people" | "phone" | "email" | "kakaoUrl" | "bizName" | "bizOwner" | "bizNumber" | "address", max: number, rows = 0, placeholder = "") => (
    <label className="block text-sm font-semibold">
      {label}
      {rows
        ? <textarea suppressHydrationWarning value={home[key]} onChange={(e) => set(key, e.target.value)} maxLength={max} rows={rows} placeholder={placeholder} className={input} />
        : <input suppressHydrationWarning value={home[key]} onChange={(e) => set(key, e.target.value)} maxLength={max} placeholder={placeholder} className={input} />}
    </label>
  );

  const save = async (published: boolean) => {
    setSaving(true);
    try {
      const next = { ...home, published: canPublish ? published : home.published };
      const response = await fetch("/api/site-home", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setHome(body.home || next);
      setSavedHome(body.home || next);
      notice.success(next.published && canPublish && published ? "홈 화면을 공개했습니다." : "초안으로 저장했습니다.");
      router.refresh();
    } catch (error) {
      notice.error(error instanceof Error && error.message ? error.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
      setConfirmPublish(false);
    }
  };

  const requestPublish = () => {
    setConfirmPublish(true);
  };

  return (
    <>
    <HomeProposals blocked={dirty} saved={savedHome} onChanged={() => { load(); router.refresh(); }} />
    <form onSubmit={(event) => { event.preventDefault(); void save(home.published); }} className="mt-10 max-w-xl space-y-6">
      <div>
        <h2 className="font-serif text-2xl">방문자가 보는 첫 화면</h2>
        <p className="mt-2 text-sm text-[var(--cw-muted)]">적은 칸만 화면에 나옵니다. 지금 상태: <b>{home.published ? "공개 중" : "초안 (방문자에게 안 보임)"}</b></p>
        <p className="mt-2 text-sm text-[var(--cw-muted)]">확인되지 않은 수치, 가격, 효과, 후기는 넣지 않습니다. 개인정보처럼 보이는 내용은 공개 전에 확인합니다.</p>
      </div>
      <div className={box}>
        <div className="grid grid-cols-2 gap-3">
          {([["personal", "개인·가게"], ["company", "소규모 회사"]] as const).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={home.type === value} onClick={() => set("type", value)} className={`border px-4 py-3 text-sm font-semibold ${home.type === value ? "border-[var(--cw-accent)] text-[var(--cw-accent)]" : "border-[var(--cw-border)] text-[var(--cw-muted)]"}`}>{label}</button>
          ))}
        </div>
        {field(words.headline, "headline", 80)}
        {field(words.intro, "intro", 300, 3)}
        <div className="text-sm font-semibold">
          {words.photo}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {home.heroImage ? <img src={home.heroImage} alt="" className="mt-2 max-h-48 w-full object-cover" /> : null}
          <div className="mt-2 flex items-center gap-4">
            <label className="cursor-pointer border border-[var(--cw-border)] px-4 py-3">
              사진 고르기
              <input suppressHydrationWarning type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void toPhotoDataUrl(file).then((url) => set("heroImage", url)).catch(() => notice.error("사진을 읽지 못했습니다."));
              }} />
            </label>
            {home.heroImage ? <button type="button" onClick={() => set("heroImage", null)} className="font-normal text-[var(--cw-muted)]">사진 빼기</button> : null}
          </div>
        </div>
      </div>
      <div className={box}>
        <p className="text-sm font-semibold">{words.points} (최대 3개)</p>
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <input suppressHydrationWarning value={point(i).title} onChange={(e) => setPoint(i, { title: e.target.value })} maxLength={40} placeholder={`${i + 1}. 제목`} aria-label={`${words.points} ${i + 1} 제목`} className={input} />
            <input suppressHydrationWarning value={point(i).text} onChange={(e) => setPoint(i, { text: e.target.value })} maxLength={200} placeholder="설명" aria-label={`${words.points} ${i + 1} 설명`} className={input} />
          </div>
        ))}
        {field(words.records, "records", 1500, 4, "한 줄에 하나씩")}
        {field(words.about, "about", 1500, 5)}
        {home.type === "company" && field("함께하는 사람", "people", 800, 3, "한 줄에 한 명씩")}
      </div>
      <div className={box}>
        <p className="text-sm font-semibold">{words.faq} (최대 5개)</p>
        {[0, 1, 2, 3, 4].map((i) => (
          <details key={i} open={i === 0 || Boolean(faq(i).q)}>
            <summary className="cursor-pointer text-sm text-[var(--cw-muted)]">질문 {i + 1}</summary>
            <input suppressHydrationWarning value={faq(i).q} onChange={(e) => setFaq(i, { q: e.target.value })} maxLength={120} placeholder="질문" aria-label={`질문 ${i + 1}`} className={input} />
            <textarea suppressHydrationWarning value={faq(i).a} onChange={(e) => setFaq(i, { a: e.target.value })} maxLength={600} rows={2} placeholder="답" aria-label={`답 ${i + 1}`} className={input} />
          </details>
        ))}
      </div>
      <div className={box}>
        <p className="text-sm font-semibold">문의받을 곳</p>
        {field("전화번호", "phone", 30)}
        {field("카카오톡 채팅 주소", "kakaoUrl", 200, 0, "https://open.kakao.com/...")}
        {field("이메일", "email", 120)}
        {home.type === "company" && <>
          {field("상호", "bizName", 60)}
          {field("대표자", "bizOwner", 40)}
          {field("사업자등록번호", "bizNumber", 30)}
          {field("주소", "address", 150)}
        </>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <button type="submit" disabled={saving} className="border border-[var(--cw-border)] px-4 py-3 text-sm font-semibold disabled:opacity-50">{home.published ? "저장" : "초안 저장"}</button>
        {canPublish ? (
          home.published
            ? <button type="button" disabled={saving} onClick={() => void save(false)} className="border border-[var(--cw-border)] px-4 py-3 text-sm font-semibold disabled:opacity-50">비공개로 돌리기</button>
            : <button type="button" disabled={saving} onClick={requestPublish} className="bg-[var(--cw-accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">공개</button>
        ) : <p className="self-center text-sm text-[var(--cw-muted)]">공개와 비공개 전환은 대표만 합니다.</p>}
      </div>
      {dirty ? <p role="status" className="text-sm font-semibold text-[var(--cw-accent)]">아직 저장하지 않은 변경이 있습니다. 미리보기에는 저장한 내용만 보입니다.</p> : null}
      <a href="/" target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-semibold text-[var(--cw-accent)]">홈 화면 미리보기</a>
      <ConfirmDialog
        isOpen={confirmPublish}
        title="홍보 홈을 공개할까요?"
        message={`${hasHomeContact(home) ? "" : "문의 수단이 하나도 없습니다. "}확인되지 않은 수치, 가격, 효과, 후기와 개인정보처럼 보이는 내용이 없는지 확인한 뒤 공개합니다.`}
        confirmText="공개하기"
        onCancel={() => setConfirmPublish(false)}
        onConfirm={() => void save(true)}
      />
    </form>
    </>
  );
}
