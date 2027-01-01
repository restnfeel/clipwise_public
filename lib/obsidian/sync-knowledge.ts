import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const MYHOME_OBSIDIAN_FOLDER = "/Users/restnfeel/workspace/llm_wiki/llm_wiki/Agent C/마이홈 지식";

export type ObsidianKnowledge = {
  id: string;
  title: string;
  summary: string | null;
  body: string;
  status: string;
  knowledge_scope?: string | null;
  updated_at?: string | null;
  topics?: string[] | null;
};

export type KnowledgePageReader = {
  count: () => Promise<number>;
  page: (from: number, size: number) => Promise<ObsidianKnowledge[]>;
};

const PAGE = 200;

function yamlEscape(value: string) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

export function knowledgeNoteMarkdown(item: ObsidianKnowledge) {
  const topics = (item.topics || []).filter(Boolean);
  return [
    "---",
    `knowledge_id: ${item.id}`,
    `title: ${yamlEscape(item.title || "제목 없음")}`,
    `status: ${item.status}`,
    `knowledge_scope: ${item.knowledge_scope || "personal"}`,
    `updated_at: ${item.updated_at || ""}`,
    topics.length ? `topics: [${topics.map((topic) => yamlEscape(topic)).join(", ")}]` : "topics: []",
    "---",
    "",
    `# ${item.title || "제목 없음"}`,
    "",
    item.summary?.trim() || "",
    "",
    item.body || "",
    "",
  ].join("\n");
}

export function noteFileName(id: string) {
  return `${id}.md`;
}

function insideFolder(folder: string, filePath: string) {
  const root = path.resolve(folder);
  const resolved = path.resolve(filePath);
  return resolved === root || resolved.startsWith(root + path.sep);
}

export async function readAllKnowledge(reader: KnowledgePageReader) {
  const items: ObsidianKnowledge[] = [];
  for (let from = 0; ; from += PAGE) {
    const batch = await reader.page(from, PAGE);
    items.push(...batch);
    if (batch.length < PAGE) break;
  }
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

export async function syncKnowledgeToObsidian(folder: string, reader: KnowledgePageReader) {
  const root = path.resolve(folder);
  await mkdir(root, { recursive: true });
  const sourceCount = await reader.count();
  const items = await readAllKnowledge(reader);
  let written = 0;
  for (const item of items) {
    const filePath = path.join(root, noteFileName(item.id));
    if (!insideFolder(root, filePath)) throw new Error("동기화 폴더 밖에는 쓰지 않습니다.");
    const next = knowledgeNoteMarkdown(item);
    let previous = "";
    try { previous = await readFile(filePath, "utf8"); } catch { previous = ""; }
    if (previous !== next) {
      await writeFile(filePath, next, "utf8");
      written += 1;
    }
  }
  const names = await readdir(root);
  const noteIds = new Set(names.filter((name) => name.endsWith(".md")).map((name) => name.slice(0, -3)));
  const matched = items.filter((item) => noteIds.has(item.id)).length;
  return { sourceCount, syncedCount: items.length, matchedCount: matched, written, folder: root };
}
