import { describe, expect, it } from "vitest";
import {
  canViewStaffWorkKnowledge,
  KNOWLEDGE_SEARCH_MISS,
  knowledgeItemReadable,
  looksLikeSecret,
  presentKnowledgeHit,
  searchKnowledgeResult,
} from "./work-knowledge";

describe("업무 지식 범위", () => {
  it("비밀번호나 키로 보이는 내용을 경고한다", () => {
    expect(looksLikeSecret("회의에서 API 연동을 논의했다")).toBe(false);
    expect(looksLikeSecret("password: hunter2secret")).toBe(true);
    expect(looksLikeSecret("api_key=abcd1234efgh")).toBe(true);
  });

  it("찾는 내용이 없으면 없다고 답한다", () => {
    expect(searchKnowledgeResult("없는 내용", [])).toEqual({ items: [], message: KNOWLEDGE_SEARCH_MISS });
    expect(searchKnowledgeResult(undefined, [])).toEqual({ items: [] });
  });

  it("검색 결과는 제목, 내용, 출처를 보여 준다", () => {
    expect(presentKnowledgeHit({
      id: "1",
      title: "온보딩",
      body: "첫 주 할 일",
      summary: "",
      source_system: "mcp",
      type: "todo",
      status: "draft",
      knowledge_scope: "personal",
      updated_at: "2026-12-26",
    })).toMatchObject({ title: "온보딩", content: "첫 주 할 일", source: "에이전트" });
  });

  it("직원은 다른 직원 개인 지식을 읽지 못하고 대표와 관리자는 읽는다", () => {
    expect(canViewStaffWorkKnowledge("staff")).toBe(false);
    expect(canViewStaffWorkKnowledge("admin")).toBe(true);
    expect(canViewStaffWorkKnowledge("representative")).toBe(true);
    const staffAccess = { workspaceIds: ["own"], ownWorkspaceIds: ["own"], includeCompany: true, role: "staff" as const, canViewStaff: false };
    expect(knowledgeItemReadable({ workspace_id: "other", knowledge_scope: "personal" }, staffAccess)).toBe(false);
    expect(knowledgeItemReadable({ workspace_id: "other", knowledge_scope: "company" }, staffAccess)).toBe(true);
    const managerAccess = { workspaceIds: ["own", "other"], ownWorkspaceIds: ["own"], includeCompany: true, role: "admin" as const, canViewStaff: true };
    expect(knowledgeItemReadable({ workspace_id: "other", knowledge_scope: "personal" }, managerAccess)).toBe(true);
  });
});
