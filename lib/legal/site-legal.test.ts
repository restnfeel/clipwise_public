import { describe, expect, it } from "vitest";
import { readSiteLegal } from "./site-legal";

describe("약관·개인정보 운영자 설정", () => {
  it("설정이 비어 있어도 운영자 호칭이 어색하지 않다", () => {
    const legal = readSiteLegal({});
    expect(legal.displayName).toBe("이 사이트 운영자");
    expect(legal.contactLine).toBe("문의 연락처는 아직 등록되지 않았습니다.");
    expect(legal.effectiveDateLine).toBe("시행일은 운영자가 확인한 뒤 표시됩니다.");
    expect(legal.missingConfirmations.length).toBeGreaterThan(0);
  });

  it("브랜드 이름만 있으면 그 이름으로 운영자를 부른다", () => {
    const legal = readSiteLegal({ NEXT_PUBLIC_BRAND_NAME: "초록 기록" });
    expect(legal.displayName).toBe("초록 기록 운영자");
  });

  it("운영자 이름과 연락처와 시행일을 그대로 보여 준다", () => {
    const legal = readSiteLegal({
      NEXT_PUBLIC_OPERATOR_NAME: "김하늘",
      NEXT_PUBLIC_OPERATOR_CONTACT: "help@example.com",
      NEXT_PUBLIC_POLICY_EFFECTIVE_DATE: "2026년 3월 1일",
    });
    expect(legal.displayName).toBe("김하늘");
    expect(legal.contactLine).toBe("문의: help@example.com");
    expect(legal.effectiveDateLine).toBe("시행일: 2026년 3월 1일");
    expect(legal.missingConfirmations).toEqual([]);
  });

  it("회사 이름과 월 요금 문구를 넣지 않는다", () => {
    const text = JSON.stringify(readSiteLegal({}));
    expect(text).not.toMatch(/디지로그|29,?000|월 29/);
  });

  it("개인정보 안내는 탈퇴 뒤에도 남는 기록을 숨기지 않는다", () => {
    const legal = readSiteLegal({});
    expect(legal.privacyFacts.join(" ")).toContain("탈퇴 기록");
    expect(legal.privacyFacts.join(" ")).toContain("지식");
  });
});
