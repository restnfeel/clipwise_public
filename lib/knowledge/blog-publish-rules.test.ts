import { describe, expect, it } from "vitest";
import { blogPublishBlock, isLeadRecord, looksLikePersonalInfo } from "./blog-publish-rules";

describe("블로그 공개 제외 규칙", () => {
  it("이메일이나 전화번호가 있으면 개인정보로 본다", () => {
    expect(looksLikePersonalInfo("문의는 hello@example.com")).toBe(true);
    expect(looksLikePersonalInfo("연락처 010-1234-5678")).toBe(true);
    expect(looksLikePersonalInfo("설치 순서를 정리했다")).toBe(false);
  });

  it("영업 리드 분류나 제외한 지식은 리드 기록으로 본다", () => {
    expect(isLeadRecord({ id: "11111111-1111-4111-8111-111111111111", title: "상담 메모", category: { name: "영업 리드" } })).toBe(true);
    expect(isLeadRecord({ id: "c7b24cb4-628c-4d2c-8136-85e02fd925ca", title: "일반 기록" })).toBe(true);
    expect(isLeadRecord({ id: "11111111-1111-4111-8111-111111111111", title: "설치 안내", topics: ["설치"] })).toBe(false);
  });

  it("개인정보 점수가 높으면 공개를 막는다", () => {
    expect(blogPublishBlock({ id: "11111111-1111-4111-8111-111111111111", title: "회의", body: "내용", ai_signals: { personalData: 0.8 } })?.code).toBe("PERSONAL_INFO");
  });
});
