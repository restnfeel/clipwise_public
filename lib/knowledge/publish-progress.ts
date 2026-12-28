export type ProgressItem = {
  status: string;
  knowledge_scope?: string | null;
  archive?: { status: string } | null;
};

const STEPS = ["작성 중", "회사 지식", "블로그 공개"] as const;

/** 블로그는 회사 지식에서 나온 공개 글만 보여 준다. */
export function isBlogPublic(item: ProgressItem) {
  return item.knowledge_scope === "company" && item.archive?.status === "published";
}

/** 예전 공개 표시만 있고 회사 지식이 아니면 블로그에는 보이지 않는다. */
export function needsCompanyForBlog(item: ProgressItem) {
  return item.archive?.status === "published" && item.knowledge_scope !== "company";
}

export function knowledgeProgress(item: ProgressItem) {
  const blog = isBlogPublic(item);
  const company = item.knowledge_scope === "company";
  const leftover = needsCompanyForBlog(item);
  const current = blog ? "블로그 공개" : leftover ? "회사 지식 전환 필요" : company ? "회사 지식" : "작성 중";
  const agentOnly = item.status === "published" && !blog;
  return {
    line: STEPS.join(" → "),
    current,
    agentOnly,
    leftover,
    label: agentOnly ? `${current} · 에이전트 공유됨` : current,
  };
}

export function blogPreviewText(item: {
  title: string;
  summary?: string | null;
  decisions?: string[] | null;
  action_items?: { task: string; owner?: string | null }[] | null;
}) {
  const decisions = (item.decisions || []).filter(Boolean);
  const tasks = (item.action_items || []).map((entry) => entry.owner ? `${entry.task} (${entry.owner})` : entry.task).filter(Boolean);
  return [
    `제목: ${item.title}`,
    `요약: ${item.summary?.trim() || "없음"}`,
    `결정:${decisions.length ? decisions.map((value) => `\n· ${value}`).join("") : " 없음"}`,
    `할 일:${tasks.length ? tasks.map((value) => `\n· ${value}`).join("") : " 없음"}`,
    "원문은 공개하지 않습니다.",
  ].join("\n");
}

export function matchesProgressFilter(item: ProgressItem, filter: string) {
  if (!filter) return true;
  const progress = knowledgeProgress(item);
  if (filter === "writing") return progress.current === "작성 중";
  if (filter === "agent") return progress.agentOnly;
  if (filter === "company") return item.knowledge_scope === "company" && !isBlogPublic(item);
  if (filter === "blog") return isBlogPublic(item);
  if (filter === "leftover") return progress.leftover;
  return true;
}
