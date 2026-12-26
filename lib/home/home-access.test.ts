import { describe, expect, it } from "vitest";
import { canEditHome, canPostKnowledgeOnHome, canPreviewHomeDraft, canPublishHome, hasHomeContact } from "./home-access";

describe("홍보 홈 권한과 공개 조건", () => {
  it("홈 편집은 대표와 관리자만 한다", () => {
    expect(canEditHome("staff")).toBe(false);
    expect(canEditHome("admin")).toBe(true);
    expect(canEditHome("representative")).toBe(true);
  });

  it("홈 공개와 내리기는 대표만 한다", () => {
    expect(canPublishHome("admin")).toBe(false);
    expect(canPublishHome("representative")).toBe(true);
  });

  it("초안은 대표와 관리자만 미리 본다", () => {
    expect(canPreviewHomeDraft("staff")).toBe(false);
    expect(canPreviewHomeDraft("admin")).toBe(true);
  });

  it("문의 수단이 하나도 없으면 공개 전에 알릴 수 있다", () => {
    expect(hasHomeContact({ phone: "", kakaoUrl: "", email: "" })).toBe(false);
    expect(hasHomeContact({ phone: "02-000-0000", kakaoUrl: "", email: "" })).toBe(true);
  });

  it("홈에는 회사 지식만 대표와 관리자가 올린다", () => {
    expect(canPostKnowledgeOnHome({ role: "staff", knowledgeScope: "company", archived: true })).toBe(false);
    expect(canPostKnowledgeOnHome({ role: "admin", knowledgeScope: "personal", archived: true })).toBe(false);
    expect(canPostKnowledgeOnHome({ role: "representative", knowledgeScope: "company", archived: true })).toBe(true);
  });
});
