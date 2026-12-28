import { describe, expect, it } from "vitest";
import { blogPreviewText, knowledgeProgress, matchesProgressFilter } from "./publish-progress";

describe("지식 공개 단계", () => {
  it("회사 지식도 블로그도 아니면 작성 중이다", () => {
    expect(knowledgeProgress({ status: "draft" }).label).toBe("작성 중");
  });

  it("에이전트에만 공유된 글은 작성 중과 에이전트 공유됨을 함께 보여 준다", () => {
    expect(knowledgeProgress({ status: "published", knowledge_scope: "personal" }).label).toBe("작성 중 · 에이전트 공유됨");
  });

  it("블로그에 올라가면 마지막 단계다", () => {
    expect(knowledgeProgress({ status: "published", knowledge_scope: "company", archive: { status: "published" } }).current).toBe("블로그 공개");
  });

  it("미리보기에는 제목 요약 결정 할 일만 넣고 원문은 빼 둔다", () => {
    const text = blogPreviewText({ title: "회의 정리", summary: "요약", decisions: ["출시"], action_items: [{ task: "공지", owner: "민수" }] });
    expect(text).toContain("제목: 회의 정리");
    expect(text).toContain("결정:\n· 출시");
    expect(text).toContain("할 일:\n· 공지 (민수)");
    expect(text).toContain("원문은 공개하지 않습니다.");
  });

  it("에이전트 공유 필터는 블로그에 없는 공유됨 글만 고른다", () => {
    expect(matchesProgressFilter({ status: "published", knowledge_scope: "personal" }, "agent")).toBe(true);
    expect(matchesProgressFilter({ status: "published", knowledge_scope: "company", archive: { status: "published" } }, "agent")).toBe(false);
  });
});
