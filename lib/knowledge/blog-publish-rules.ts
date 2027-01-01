import { canPublishOwnKnowledgeDirectly } from "./share-knowledge-rules";

/** 이전에 공개에서 뺀 지식. 표시와 발행을 모두 막는다. */
export const BLOG_PUBLISH_DENIED_IDS = new Set([
  "c7b24cb4-628c-4d2c-8136-85e02fd925ca",
  "15a1f0df-f371-4bde-8170-07d66c5ad893",
  "c18e1b98-1859-4630-b1fa-3e5241b03b14",
]);

const LEAD = /리드|lead/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const MOBILE = /(?:\+82[-\s]?)?0?1[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/;
const PHONE = /\b\d{2,3}[-\s]\d{3,4}[-\s]\d{4}\b/;
const RESIDENT = /\b\d{6}[-\s]?[1-4]\d{6}\b/;

export type BlogPublishCandidate = {
  id: string;
  title?: string | null;
  summary?: string | null;
  body?: string | null;
  topics?: string[] | null;
  company_title?: string | null;
  company_summary?: string | null;
  company_body?: string | null;
  category?: { name?: string | null } | null;
  ai_signals?: { personalData?: number } | null;
  blog_publish_eligible?: boolean | null;
};

export function canMarkBlogPublish(role: string | null): boolean {
  return canPublishOwnKnowledgeDirectly(role);
}

export function looksLikePersonalInfo(text: string): boolean {
  const value = text || "";
  return EMAIL.test(value) || MOBILE.test(value) || PHONE.test(value) || RESIDENT.test(value);
}

export function isLeadRecord(item: BlogPublishCandidate): boolean {
  if (BLOG_PUBLISH_DENIED_IDS.has(item.id)) return true;
  if (item.category?.name && LEAD.test(item.category.name)) return true;
  if ((item.topics || []).some((topic) => LEAD.test(topic))) return true;
  return Boolean(item.title && LEAD.test(item.title));
}

export function knowledgeTextForPrivacy(item: BlogPublishCandidate): string {
  return [item.title, item.summary, item.body, item.company_title, item.company_summary, item.company_body]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .join("\n");
}

export function blogPublishBlock(item: BlogPublishCandidate): { code: string; message: string } | null {
  if (BLOG_PUBLISH_DENIED_IDS.has(item.id) || isLeadRecord(item)) {
    return { code: "LEAD_RECORD", message: "실존 인물 리드 기록은 블로그에 공개하지 않습니다." };
  }
  const personalSignal = item.ai_signals?.personalData;
  if ((typeof personalSignal === "number" && personalSignal >= 0.5) || looksLikePersonalInfo(knowledgeTextForPrivacy(item))) {
    return { code: "PERSONAL_INFO", message: "개인정보로 보이는 내용이 있어 블로그에 공개하지 않습니다." };
  }
  return null;
}

export function isMarkedForBlogPublish(item: BlogPublishCandidate): boolean {
  return item.blog_publish_eligible === true;
}
