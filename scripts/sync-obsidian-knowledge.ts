import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MYHOME_OBSIDIAN_FOLDER, syncKnowledgeToObsidian, type ObsidianKnowledge } from "../lib/obsidian/sync-knowledge.ts";

function loadEnv(file: string) {
  const out: Record<string, string> = {};
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
      const index = trimmed.indexOf("=");
      out[trimmed.slice(0, index)] = trimmed.slice(index + 1);
    }
  } catch {
    // .env 가 없으면 이미 있는 환경 변수만 쓴다.
  }
  return out;
}

const env = { ...loadEnv(path.join(process.cwd(), ".env")), ...process.env };
const url = env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
if (!url || !key) {
  console.error("Supabase 설정이 없습니다.");
  process.exit(1);
}

const supabase = createClient(url, key);
const folder = env.MYHOME_OBSIDIAN_FOLDER?.trim() || MYHOME_OBSIDIAN_FOLDER;

const reader = {
  async count() {
    const { count, error } = await supabase.from("cw_knowledge_items").select("id", { count: "exact", head: true });
    if (error) throw new Error("지식 수를 읽지 못했습니다.");
    return count || 0;
  },
  async page(from: number, size: number) {
    const { data, error } = await supabase
      .from("cw_knowledge_items")
      .select("id,title,summary,body,status,knowledge_scope,updated_at,topics")
      .order("id", { ascending: true })
      .range(from, from + size - 1);
    if (error) throw new Error("지식을 읽지 못했습니다.");
    return (data || []) as ObsidianKnowledge[];
  },
};

const result = await syncKnowledgeToObsidian(folder, reader);
console.log(JSON.stringify({
  sourceCount: result.sourceCount,
  syncedCount: result.syncedCount,
  matchedCount: result.matchedCount,
  written: result.written,
  folder: result.folder,
  countsMatch: result.sourceCount === result.syncedCount && result.syncedCount === result.matchedCount,
}));
if (result.sourceCount !== result.syncedCount || result.syncedCount !== result.matchedCount) process.exit(2);
