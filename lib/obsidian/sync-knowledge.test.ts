import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { knowledgeNoteMarkdown, syncKnowledgeToObsidian, type ObsidianKnowledge } from "./sync-knowledge";

function readerOf(items: ObsidianKnowledge[]) {
  return {
    count: async () => items.length,
    page: async (from: number, size: number) => items.slice(from, from + size),
  };
}

describe("옵시디언 지식 동기화", () => {
  it("화면 목록 한도를 넘어 전부 읽는다", async () => {
    const items = Array.from({ length: 120 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      title: `지식 ${index}`,
      summary: "",
      body: "본문",
      status: "draft",
    }));
    const folder = await mkdtemp(path.join(os.tmpdir(), "myhome-notes-"));
    const result = await syncKnowledgeToObsidian(folder, readerOf(items));
    expect(result.sourceCount).toBe(120);
    expect(result.syncedCount).toBe(120);
    expect(result.matchedCount).toBe(120);
  });

  it("동기화를 두 번 실행해도 노트가 중복되지 않는다", async () => {
    const items = [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "설치", summary: "요약", body: "본문", status: "reviewed" }];
    const folder = await mkdtemp(path.join(os.tmpdir(), "myhome-notes-"));
    await syncKnowledgeToObsidian(folder, readerOf(items));
    const second = await syncKnowledgeToObsidian(folder, readerOf(items));
    expect(second.matchedCount).toBe(1);
    expect(second.written).toBe(0);
    expect(await readFile(path.join(folder, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.md"), "utf8")).toBe(knowledgeNoteMarkdown(items[0]));
  });

  it("동기화 뒤 기존 옵시디언 노트는 바뀌지 않는다", async () => {
    const vault = await mkdtemp(path.join(os.tmpdir(), "myhome-vault-"));
    const outside = path.join(vault, "기존 노트.md");
    await writeFile(outside, "원래 내용", "utf8");
    const folder = path.join(vault, "Agent C", "마이홈 지식");
    await mkdir(folder, { recursive: true });
    await syncKnowledgeToObsidian(folder, readerOf([{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", title: "새 지식", summary: "", body: "본문", status: "draft" }]));
    expect(await readFile(outside, "utf8")).toBe("원래 내용");
  });
});
