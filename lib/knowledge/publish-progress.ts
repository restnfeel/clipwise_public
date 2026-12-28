export type ProgressItem = {
  status: string;
  knowledge_scope?: string | null;
  archive?: { status: string } | null;
};

const STEPS = ["작성 중", "회사 지식", "블로그 공개"] as const;

export function knowledgeProgress(item: ProgressItem) {
  const blog = item.archive?.status === "published";
  const company = item.knowledge_scope === "company";
  const current = blog ? "블로그 공개" : company ? "회사 지식" : "작성 중";
  const agentOnly = item.status === "published" && !blog;
  return {
    line: STEPS.join(" → "),
    current,
    agentOnly,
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
  if (filter === "company") return item.knowledge_scope === "company" && item.archive?.status !== "published";
  if (filter === "blog") return item.archive?.status === "published";
  return true;
}
