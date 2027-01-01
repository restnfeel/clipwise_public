"use client";

import { useEffect, useState } from "react";
import { Check, ExternalLink, Globe, Loader2, ShieldAlert, Sparkles, Trash2, Undo2, X } from "lucide-react";
import { CwDetailDrawer } from "@/components/cw/CwDetailDrawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notice } from "@/lib/notice";
import { HOME_SECTIONS } from "@/lib/home/content";
import { AI_CATEGORY_LIMIT, type AiSignals } from "@/lib/knowledge/hub/types";
import { categoryHex } from "@/components/knowledge/hub/category-colors";
import { errorMessage, hubFetch, STATUS_LABELS, type KnowledgeCategory, type KnowledgeItem } from "@/components/knowledge/hub/hub-client";
import { KnowledgeLinksSection } from "@/components/knowledge/hub/KnowledgeLinksSection";
import { blogPreviewText, isBlogPublic, knowledgeProgress, needsCompanyForBlog } from "@/lib/knowledge/publish-progress";
import { SHARE_BLOG_CONFIRM } from "@/lib/knowledge/share-knowledge-rules";
import { blogPublishBlock } from "@/lib/knowledge/blog-publish-rules";

type Props = {
  itemId: string;
  initial: KnowledgeItem | null;
  categories: KnowledgeCategory[];
  onClose: () => void;
  onOpenItem: (id: string) => void;
  onChanged: (item?: KnowledgeItem) => void;
  onReview: (item: KnowledgeItem, next: string) => Promise<KnowledgeItem | null>;
  onDelete: (item: KnowledgeItem) => void;
};

type EnrichResult = { item: KnowledgeItem; categoryAction: string; categoryName: string | null; linksSuggested: number; warning: string | null };

const PRIORITY_LABELS = ["낮음", "참고", "유용", "핵심"];
const sectionTitle = "text-xs font-semibold text-[var(--cw-ink)]";
const subtle = "inline-flex items-center gap-1 border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold text-[var(--cw-muted)] hover:text-[var(--cw-ink)]";
const primary = "inline-flex items-center gap-1 border border-[var(--cw-accent)] bg-[var(--cw-accent)] px-3 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50";

/** AI 점수는 0~1 비율 또는 1~4 단계로 올 수 있어 1~4로 맞춘다. */
function priorityLevel(score?: number) {
  if (typeof score !== "number") return null;
  const level = score <= 1 ? 1 + Math.round(score * 3) : Math.round(score);
  return Math.min(4, Math.max(1, level));
}

function AiBadges({ signals }: { signals?: AiSignals | null }) {
  if (!signals?.aiStatus) return null;
  if (signals.aiStatus !== "ok") return <p className="text-xs text-[var(--cw-muted)]">AI 보조 판정 정보 없이 정리된 지식입니다.</p>;
  const level = priorityLevel(signals.priority);
  const badge = "inline-flex items-center gap-1 border px-2 py-0.5 text-xs font-semibold";
  return <div className="flex flex-wrap gap-2">
    {(signals.personalData ?? 0) >= 0.5 && <span className={`${badge} border-red-500 text-red-600`}><ShieldAlert className="h-3 w-3" /> 개인정보 주의</span>}
    {level && <span className={`${badge} border-[var(--cw-border)] text-[var(--cw-ink)]`}>보존 가치 {level}/4 · {PRIORITY_LABELS[level - 1]}</span>}
    {(signals.reviewRecommended ?? 0) >= 0.5 && <span className={`${badge} border-amber-500 text-amber-600`}>검토 권장</span>}
  </div>;
}

export function KnowledgeDetailDrawer({ itemId, initial, categories, onClose, onOpenItem, onChanged, onReview, onDelete }: Props) {
  const [item, setItem] = useState<KnowledgeItem | null>(initial);
  const [tagDraft, setTagDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [enriching, setEnriching] = useState(false);
  const [linksKey, setLinksKey] = useState(0);
  const [archiving, setArchiving] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmShareBlog, setConfirmShareBlog] = useState(false);
  const [pendingHomeSection, setPendingHomeSection] = useState<string | null>(null);
  const [siteRole, setSiteRole] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${itemId}`, undefined, "지식을 찾을 수 없습니다.")
      .then((body) => { if (alive) setItem(body.item); })
      .catch((error) => { if (alive) { notice.error(errorMessage(error, "지식을 찾을 수 없습니다.")); onClose(); } });
    void fetch("/api/members/me", { cache: "no-store" }).then(async (response) => {
      if (!alive || !response.ok) return;
      const body = await response.json() as { siteRole?: string };
      setSiteRole(body.siteRole || null);
    });
    return () => { alive = false; };
  }, [itemId, onClose]);

  if (!item) return <CwDetailDrawer eyebrow="지식" title="불러오는 중" onClose={onClose}><Loader2 className="h-5 w-5 animate-spin text-[var(--cw-accent)]" /></CwDetailDrawer>;

  const patch = async (body: Record<string, unknown>, success: string) => {
    setSaving(true);
    try {
      const result = await hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${item.id}`, { method: "PATCH", body }, "지식을 수정하지 못했습니다.");
      setItem(result.item); onChanged(result.item); notice.success(success);
    } catch (error) { notice.error(errorMessage(error, "지식을 수정하지 못했습니다.")); }
    finally { setSaving(false); }
  };
  const addTag = () => {
    const tag = tagDraft.replace(/^#+/, "").trim();
    if (!tag) return;
    if (item.topics.includes(tag)) { setTagDraft(""); return; }
    setTagDraft("");
    void patch({ topics: [...item.topics, tag] }, "태그를 추가했습니다.");
  };
  const enrich = async () => {
    setEnriching(true);
    try {
      const result = await hubFetch<EnrichResult>(`/api/knowledge/${item.id}/enrich`, { method: "POST" }, "AI 정리에 실패했습니다.");
      setItem(result.item); onChanged(result.item); setLinksKey((key) => key + 1);
      const parts = [`분류: ${result.categoryName || "변경 없음"}`, `연결 제안 ${result.linksSuggested}건`];
      notice.success(`AI 정리를 마쳤습니다. ${parts.join(" · ")}${result.warning ? ` (${result.warning})` : ""}`);
    } catch (error) { notice.error(errorMessage(error, "AI 정리에 실패했습니다.")); }
    finally { setEnriching(false); }
  };
  const setArchive = async (publish: boolean) => {
    setConfirmArchive(false);
    setArchiving(true);
    const fallback = publish ? "블로그에 공개하지 못했습니다." : "블로그에서 내리지 못했습니다.";
    try {
      await hubFetch(`/api/knowledge/${item.id}/archive`, { method: publish ? "POST" : "DELETE", body: publish ? { confirmed: true } : undefined }, fallback);
      const refreshed = await hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${item.id}`, undefined, fallback);
      setItem(refreshed.item); onChanged(refreshed.item);
      notice.success(publish ? "블로그에 공개했습니다." : "블로그에서 내렸습니다.");
    } catch (error) { notice.error(errorMessage(error, fallback)); }
    finally { setArchiving(false); }
  };
  const requestBlog = async () => {
    setSaving(true);
    try {
      await hubFetch("/api/knowledge/share", { method: "POST", body: { itemId: item.id, publishToBlog: true } }, "공개 요청을 보내지 못했습니다.");
      const refreshed = await hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${item.id}`, undefined, "지식을 다시 읽지 못했습니다.");
      setItem(refreshed.item); onChanged(refreshed.item);
      notice.success("블로그 공개를 요청했습니다. 대표나 관리자가 승인하면 공개됩니다.");
    } catch (error) { notice.error(errorMessage(error, "공개 요청을 보내지 못했습니다.")); }
    finally { setSaving(false); }
  };
  const shareCompany = async (confirmedBlog = false) => {
    setConfirmShareBlog(false);
    setSaving(true);
    try {
      const result = await hubFetch<{ direct?: boolean }>("/api/knowledge/share", { method: "POST", body: { itemId: item.id, confirmedBlog: confirmedBlog || undefined } }, "회사에 공유하지 못했습니다.");
      const refreshed = await hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${item.id}`, undefined, "지식을 다시 읽지 못했습니다.");
      setItem(refreshed.item); onChanged(refreshed.item);
      notice.success(result.direct ? "회사에 공유했습니다." : "회사에 공유를 요청했습니다.");
    } catch (error) { notice.error(errorMessage(error, "회사에 공유하지 못했습니다.")); }
    finally { setSaving(false); }
  };
  const unshareCompany = async () => {
    setSaving(true);
    try {
      await hubFetch(`/api/knowledge/${item.id}/share`, { method: "DELETE" }, "회사에서 빼지 못했습니다.");
      const refreshed = await hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${item.id}`, undefined, "지식을 다시 읽지 못했습니다.");
      setItem(refreshed.item); onChanged(refreshed.item);
      notice.success("회사에서 뺐습니다. 작성자의 업무 지식에는 남아 있습니다.");
    } catch (error) { notice.error(errorMessage(error, "회사에서 빼지 못했습니다.")); }
    finally { setSaving(false); }
  };
  const setBlogEligible = async (eligible: boolean) => {
    setSaving(true);
    try {
      await hubFetch(`/api/knowledge/${item.id}/blog-eligible`, { method: "POST", body: { eligible } }, "블로그 공개 가능 표시를 바꾸지 못했습니다.");
      const refreshed = await hubFetch<{ item: KnowledgeItem }>(`/api/knowledge/${item.id}`, undefined, "지식을 다시 읽지 못했습니다.");
      setItem(refreshed.item); onChanged(refreshed.item);
      notice.success(eligible ? "블로그 공개 가능으로 표시했습니다." : "블로그 공개 가능 표시를 지웠습니다.");
    } catch (error) { notice.error(errorMessage(error, "블로그 공개 가능 표시를 바꾸지 못했습니다.")); }
    finally { setSaving(false); }
  };
  const setHomeSection = async (homeSection: string | null) => {
    setSaving(true);
    try {
      await hubFetch(`/api/knowledge/${item.id}/archive`, { method: "PATCH", body: { homeSection, confirmed: homeSection ? true : undefined } }, "홈 칸을 저장하지 못했습니다.");
      const next = { ...item, home_section: homeSection };
      setItem(next); onChanged(next); notice.success(homeSection ? "홈에 표시했습니다." : "홈에서 뺐습니다.");
    } catch (error) { notice.error(errorMessage(error, "홈 칸을 저장하지 못했습니다.")); }
    finally { setSaving(false); setPendingHomeSection(null); }
  };
  const blogLive = isBlogPublic(item);
  const leftover = needsCompanyForBlog(item);
  const manager = siteRole === "representative" || siteRole === "admin";
  const own = item.owned === true;
  const publishBlock = blogPublishBlock(item);
  const marked = item.blog_publish_eligible === true;
  const progress = knowledgeProgress(item);
  const review = async (next: string) => { const updated = await onReview(item, next); if (updated) setItem(updated); };

  const aiCategoryCount = categories.filter((category) => category.origin === "ai").length;
  const categoryNote = item.category_source === "user"
    ? "사용자 지정 · AI가 바꾸지 않습니다"
    : item.category_source === "ai" ? `AI 분류${typeof item.category_confidence === "number" ? ` · 신뢰도 ${Math.round(item.category_confidence * 100)}%` : ""}` : null;

  return <CwDetailDrawer
    eyebrow={`${item.source_system} · ${STATUS_LABELS[item.status] || item.status} · ${new Date(item.updated_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" })}`}
    title={item.title}
    onClose={onClose}
    footer={<>
      <button type="button" onClick={() => onDelete(item)} className="mr-auto inline-flex items-center gap-1 border border-[var(--cw-border)] px-3 py-2 text-xs font-semibold text-red-600 hover:border-red-600"><Trash2 className="h-3 w-3" /> 지식함에서 제거</button>
      <button type="button" onClick={() => void enrich()} disabled={enriching} className={subtle}>{enriching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} {enriching ? "AI 정리 중…" : "AI 정리"}</button>
      {item.status === "draft" && <button type="button" onClick={() => void review("reviewed")} className={primary}><Check className="h-3 w-3" /> 검토 완료로 표시</button>}
      {item.status === "reviewed" && <><button type="button" onClick={() => void review("draft")} className={subtle}><Undo2 className="h-3 w-3" /> 검토 취소</button><button type="button" onClick={() => void review("published")} className={primary}>에이전트에 공유하기</button></>}
      {manager && !marked && !publishBlock && <button type="button" onClick={() => void setBlogEligible(true)} disabled={saving} className={subtle}>블로그 공개 가능으로 표시</button>}
      {manager && marked && <button type="button" onClick={() => void setBlogEligible(false)} disabled={saving} className={subtle}>공개 가능 표시 해제</button>}
      {manager && !blogLive && <button type="button" onClick={() => setConfirmArchive(true)} disabled={archiving} className={primary}>{archiving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Globe className="h-3 w-3" />} 블로그에 공개</button>}
      {manager && blogLive && <button type="button" onClick={() => void setArchive(false)} disabled={archiving} className={subtle}>{archiving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Undo2 className="h-3 w-3" />} 블로그에서 내리기</button>}
      {manager && leftover && <button type="button" onClick={() => void setArchive(false)} disabled={archiving} className={subtle}>{archiving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Undo2 className="h-3 w-3" />} 공개 표시 내리기</button>}
      {!manager && own && !blogLive && item.share_status !== "pending" && <button type="button" onClick={() => void requestBlog()} disabled={saving} className={primary}>공개 요청</button>}
      {own && item.share_status !== "pending" && item.knowledge_scope !== "company" && <button type="button" onClick={() => leftover ? setConfirmShareBlog(true) : void shareCompany()} disabled={saving} className={subtle}>회사에 공유</button>}
      {manager && item.knowledge_scope === "company" && <button type="button" onClick={() => void unshareCompany()} disabled={saving} className={subtle}>회사에서 빼기</button>}
      {item.status === "published" && <button type="button" onClick={() => void review("reviewed")} className={subtle}><Undo2 className="h-3 w-3" /> 공유 취소</button>}
    </>}
  >
    <p className="text-sm text-[var(--cw-ink)]">{progress.line}</p>
    <p className="text-xs text-[var(--cw-muted)]">지금: {progress.label}</p>
    <p className="text-xs text-[var(--cw-muted)]">{marked ? "블로그 공개 가능으로 표시됨" : "블로그 공개 가능 표시 없음"}{publishBlock ? ` · ${publishBlock.message}` : ""}</p>
    {item.share_status === "pending" && <p className="text-xs text-[var(--cw-muted)]">승인 대기 중입니다. 승인 전에는 회사 지식도 블로그도 되지 않습니다.</p>}
    {leftover && <p className="text-xs text-[var(--cw-muted)]">예전 공개 표시만 남아 있고, 회사 지식이 아니라 블로그에는 보이지 않습니다. 블로그에 공개를 누르면 회사 지식으로 바꿉니다.</p>}
    {blogLive && item.archive && <a href={`/blog/${item.archive.slugid}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 border border-[var(--cw-accent)] px-4 py-3 text-sm font-semibold text-[var(--cw-accent)] hover:bg-[var(--cw-panel)]"><Globe className="h-4 w-4" /> 블로그 공개 중<ExternalLink className="ml-auto h-4 w-4" /></a>}
    {blogLive && manager && <label className="block border border-[var(--cw-border)] bg-[var(--cw-panel)] p-4">
      <span className={sectionTitle}>홈에 표시</span>
      <p className="mt-2 text-xs text-[var(--cw-muted)]">올리기 전에 사람 이름, 내부 결정, 할 일이 없는지 확인합니다.</p>
      <select suppressHydrationWarning value={item.home_section || ""} disabled={saving} onChange={(e) => {
        const next = e.target.value || null;
        if (next) setPendingHomeSection(next);
        else void setHomeSection(null);
      }} className="mt-2 w-full border border-[var(--cw-border)] bg-[var(--cw-paper)] px-2 py-2 text-sm text-[var(--cw-ink)]">
        <option value="">홈에는 보이지 않음</option>
        {HOME_SECTIONS.map((section) => <option key={section.key} value={section.key}>{section.label}</option>)}
      </select>
    </label>}
    <section className="grid gap-4 border border-[var(--cw-border)] bg-[var(--cw-panel)] p-4 md:grid-cols-[minmax(0,16rem)_1fr]">
      <div>
        <p className={sectionTitle}>분류</p>
        <div className="mt-2 flex items-center gap-2">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: categoryHex(item.category?.color) }} />
          <select suppressHydrationWarning value={item.category_id || ""} disabled={saving} onChange={(e) => void patch({ categoryId: e.target.value || null }, "분류를 바꿨습니다.")} aria-label="분류" className="min-w-0 flex-1 border border-[var(--cw-border)] bg-[var(--cw-paper)] px-2 py-2 text-sm">
            <option value="">미분류</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </div>
        {categoryNote && <p className="mt-1.5 text-xs text-[var(--cw-muted)]">{categoryNote}</p>}
        {aiCategoryCount >= AI_CATEGORY_LIMIT && item.category_source !== "user" && <p className="mt-1 text-xs text-[var(--cw-muted)]">AI 분류 한도({AI_CATEGORY_LIMIT}개)에 도달해 새 분류는 만들지 않습니다.</p>}
      </div>
      <div>
        <p className={sectionTitle}>태그{item.topics_source === "user" ? " · 사용자 지정" : item.topics_source === "ai" ? " · AI 추출" : ""}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {item.topics.map((topic) => <span key={topic} className="inline-flex items-center gap-1 bg-[var(--cw-paper)] px-2 py-1 text-xs text-[var(--cw-ink)]">#{topic}<button type="button" disabled={saving} onClick={() => void patch({ topics: item.topics.filter((value) => value !== topic) }, "태그를 지웠습니다.")} aria-label={`${topic} 태그 지우기`} className="text-[var(--cw-muted)] hover:text-red-600"><X className="h-3 w-3" /></button></span>)}
          <input suppressHydrationWarning value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} disabled={saving} maxLength={30} placeholder="+ 태그" aria-label="태그 추가"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); addTag(); } }}
            className="w-28 border border-dashed border-[var(--cw-border)] bg-transparent px-2 py-1 text-xs outline-none focus:border-[var(--cw-accent)]" />
        </div>
      </div>
      <div className="md:col-span-2"><AiBadges signals={item.ai_signals} /></div>
    </section>
    {item.summary && <section><p className={sectionTitle}>요약</p><p className="mt-2 whitespace-pre-wrap">{item.summary}</p></section>}
    <KnowledgeLinksSection itemId={item.id} refreshKey={linksKey} onOpenItem={onOpenItem} onChanged={() => onChanged()} />
    {item.decisions?.length > 0 && <section><p className={sectionTitle}>결정</p><ul className="mt-2 list-disc space-y-1 pl-5">{item.decisions.map((value) => <li key={value}>{value}</li>)}</ul></section>}
    {item.action_items?.length > 0 && <section><p className={sectionTitle}>할 일</p><ul className="mt-2 space-y-1">{item.action_items.map((value) => <li key={value.task}>□ {value.task}{value.owner ? ` · ${value.owner}` : ""}</li>)}</ul></section>}
    <ConfirmDialog isOpen={confirmArchive} title="블로그에 공개" message={`${blogPreviewText(item)}\n\n로그인 없이 누구나 볼 수 있는 블로그에 공개합니다. 검토 완료·공유·회사 지식 처리가 함께 됩니다. 사람 이름이나 내부 결정이 없는지 확인해 주세요.`} confirmText="공개" cancelText="취소" onConfirm={() => void setArchive(true)} onCancel={() => setConfirmArchive(false)} />
    <ConfirmDialog isOpen={confirmShareBlog} title="회사에 공유할까요?" message={`${SHARE_BLOG_CONFIRM}. 예전 공개 표시가 남아 있어, 회사 지식이 되면 로그인 없이 누구나 볼 수 있습니다.`} confirmText="공유" cancelText="취소" onConfirm={() => void shareCompany(true)} onCancel={() => setConfirmShareBlog(false)} />
    <ConfirmDialog isOpen={Boolean(pendingHomeSection)} title="홈에 표시할까요?" message="사람 이름, 내부 결정, 할 일처럼 밖에 내보내면 안 될 내용이 없는지 확인했습니다." confirmText="표시" cancelText="취소" onConfirm={() => { if (pendingHomeSection) void setHomeSection(pendingHomeSection); }} onCancel={() => setPendingHomeSection(null)} />
    <section><p className={sectionTitle}>원문</p><p className="mt-2 whitespace-pre-wrap break-words border-l-2 border-[var(--cw-border)] pl-4">{item.body || "원문이 없습니다."}</p></section>
  </CwDetailDrawer>;
}
