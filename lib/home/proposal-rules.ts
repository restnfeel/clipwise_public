import { z } from "zod";
import { HOME_SECTIONS, type HomeContent, type HomeSectionKey } from "./content";

export class HomeProposalError extends Error {
  constructor(public code: string, message: string, public status = 400) {
    super(message);
  }
}

export const HOME_PROPOSAL_GUIDE =
  "근거 지식에 없는 숫자, 가격, 효과, 후기는 쓰지 마세요. 사람 이름, 연락처, 내부 결정, 할 일도 넣지 마세요.";

export const HOME_PROPOSAL_PROMPT =
  "마이홈의 home_context 도구로 지금 홈 내용과 블로그에 공개한 회사 지식을 읽고, 근거가 있는 내용만으로 홈 수정안을 만들어 home_propose 도구로 올려 줘.";

const text = (max: number) => z.string().trim().min(1).max(max);
const evidence = z.array(z.string().uuid()).min(1).max(5).describe("근거가 된 지식 id (home_context 의 knowledgeId)");
const sectionKey = z.enum(HOME_SECTIONS.map((section) => section.key) as [HomeSectionKey, ...HomeSectionKey[]]);

export const proposalChangesSchema = z.strictObject({
  headline: z.strictObject({ value: text(80), evidence }).optional().describe("첫 문구, 80자 이내"),
  intro: z.strictObject({ value: text(300), evidence }).optional().describe("소개, 300자 이내"),
  points: z.array(z.strictObject({ title: text(40), text: text(200), evidence })).min(1).max(3).optional().describe("강점 최대 3개"),
  records: z.strictObject({ value: text(1500), evidence }).optional().describe("사례, 한 줄에 하나씩 1500자 이내"),
  faq: z.array(z.strictObject({ q: text(120), a: text(600), evidence })).min(1).max(5).optional().describe("자주 묻는 것 최대 5개"),
  sections: z.array(z.strictObject({
    knowledgeId: z.string().uuid(),
    section: sectionKey.nullable().describe("홈 칸. null 이면 홈 칸에서 뺌"),
    evidence: evidence.optional().describe("비우면 그 글 자체가 근거"),
  })).min(1).max(10).optional().describe("글의 홈 칸 배치"),
});
export type ProposalChanges = z.infer<typeof proposalChangesSchema>;

export type ProposalSource = {
  knowledgeId: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  content: string;
  publishedAt: string | null;
  homeSection: HomeSectionKey | null;
};

export type EvidenceRef = { knowledgeId: string; title: string; slug: string };
type Field = "headline" | "intro" | "points" | "records" | "faq";
type FieldValue<K extends Field> = HomeContent[K];

type ItemBase = {
  key: string;
  state: "pending" | "applied" | "held";
  /** 항목 안의 줄마다 근거. */
  evidence: EvidenceRef[][];
  unsupportedNumbers: string[];
  reviewedBy?: string;
  reviewedAt?: string;
};

export type FieldItem = { [K in Field]: ItemBase & { field: K; value: FieldValue<K>; before?: FieldValue<K> } }[Field];
export type SectionItem = ItemBase & { field: "section"; knowledgeId: string; title: string; value: HomeSectionKey | null; before?: HomeSectionKey | null };
export type ProposalItem = FieldItem | SectionItem;

export type HomeProposal = { id: string; createdBy: string; summary: string; items: ProposalItem[]; version: number; createdAt: string };

export const FIELD_LABEL: Record<Field, string> = {
  headline: "첫 문구",
  intro: "소개",
  points: "강점",
  records: "사례",
  faq: "자주 묻는 것",
};

export function itemLabel(item: ProposalItem) {
  return item.field === "section" ? `홈 칸 배치: ${item.title}` : FIELD_LABEL[item.field];
}

export function sectionLabel(section: HomeSectionKey | null | undefined) {
  return HOME_SECTIONS.find((entry) => entry.key === section)?.label ?? "홈 칸 없음";
}

export function describeValue(field: ProposalItem["field"], value: unknown): string {
  if (field === "section") return sectionLabel(value as HomeSectionKey | null);
  if (field === "points") return ((value as HomeContent["points"]) || []).filter((p) => p.title || p.text).map((p) => `${p.title}: ${p.text}`).join("\n");
  if (field === "faq") return ((value as HomeContent["faq"]) || []).filter((f) => f.q || f.a).map((f) => `Q. ${f.q}\nA. ${f.a}`).join("\n\n");
  return String(value ?? "");
}

function numbersIn(value: string) {
  return value.match(/\d+(?:[.,]\d+)*/g) || [];
}

export function buildProposalItems(changes: ProposalChanges, sources: Map<string, ProposalSource>): ProposalItem[] {
  const source = (id: string) => {
    const found = sources.get(id);
    if (!found) throw new HomeProposalError("INVALID_EVIDENCE", `근거로 쓸 수 없는 지식입니다: ${id}. 블로그에 공개된 회사 지식만 쓸 수 있습니다.`);
    return found;
  };
  const refs = (ids: string[]): EvidenceRef[] => Array.from(new Set(ids)).map((id) => {
    const found = source(id);
    return { knowledgeId: id, title: found.title, slug: found.slug };
  });
  const unsupported = (value: string, ids: string[]) => {
    const known = new Set(ids.flatMap((id) => {
      const found = source(id);
      return numbersIn(`${found.title} ${found.excerpt ?? ""} ${found.content}`);
    }));
    return numbersIn(value).filter((n) => !known.has(n));
  };
  const base = (key: string, parts: { text: string; ids: string[] }[]): ItemBase => ({
    key,
    state: "pending",
    evidence: parts.map((part) => refs(part.ids)),
    unsupportedNumbers: Array.from(new Set(parts.flatMap((part) => unsupported(part.text, part.ids)))),
  });

  const items: ProposalItem[] = [];
  for (const field of ["headline", "intro", "records"] as const) {
    const change = changes[field];
    if (change) items.push({ ...base(field, [{ text: change.value, ids: change.evidence }]), field, value: change.value });
  }
  if (changes.points) {
    items.push({
      ...base("points", changes.points.map((p) => ({ text: `${p.title} ${p.text}`, ids: p.evidence }))),
      field: "points",
      value: changes.points.map(({ title, text }) => ({ title, text })),
    });
  }
  if (changes.faq) {
    items.push({
      ...base("faq", changes.faq.map((f) => ({ text: `${f.q} ${f.a}`, ids: f.evidence }))),
      field: "faq",
      value: changes.faq.map(({ q, a }) => ({ q, a })),
    });
  }
  const seen = new Set<string>();
  for (const entry of changes.sections || []) {
    if (seen.has(entry.knowledgeId)) throw new HomeProposalError("DUPLICATE_SECTION", "같은 글의 홈 칸을 두 번 정할 수 없습니다.");
    seen.add(entry.knowledgeId);
    const target = source(entry.knowledgeId);
    items.push({
      ...base(`section:${entry.knowledgeId}`, [{ text: "", ids: [entry.knowledgeId, ...(entry.evidence || [])] }]),
      field: "section",
      knowledgeId: entry.knowledgeId,
      title: target.title,
      value: entry.section,
    });
  }
  if (!items.length) throw new HomeProposalError("EMPTY_PROPOSAL", "바꿀 항목을 하나 이상 넣어 주세요.");
  return items;
}

export function evidenceIds(items: ProposalItem[]) {
  return Array.from(new Set(items.flatMap((item) => item.evidence.flat().map((ref) => ref.knowledgeId))));
}

export function proposalEvidenceIds(changes: ProposalChanges) {
  const ids = [
    ...(changes.headline?.evidence || []),
    ...(changes.intro?.evidence || []),
    ...(changes.records?.evidence || []),
    ...(changes.points || []).flatMap((p) => p.evidence),
    ...(changes.faq || []).flatMap((f) => f.evidence),
    ...(changes.sections || []).flatMap((s) => [s.knowledgeId, ...(s.evidence || [])]),
  ];
  return Array.from(new Set(ids));
}

/** AI에게 보여 줄 현재 홈. 연락처, 사업자 정보, 이미지는 빼고 보낸다. */
export function homeForAgent(home: HomeContent) {
  return {
    type: home.type,
    published: home.published,
    headline: home.headline,
    intro: home.intro,
    points: home.points.filter((p) => p.title || p.text),
    records: home.records,
    faq: home.faq.filter((f) => f.q || f.a),
  };
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.keys(value).sort().map((key) => [key, stable((value as Record<string, unknown>)[key])]);
  }
  return value ?? null;
}

/** jsonb 는 키 순서를 바꾸므로 순서와 상관없이 비교한다. */
export function sameValue(a: unknown, b: unknown) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}
