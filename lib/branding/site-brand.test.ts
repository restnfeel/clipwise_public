import { describe, expect, it } from "vitest";
import { DEFAULT_BRAND_NAME, readSiteBrand } from "./site-brand";

describe("사이트 이름 설정", () => {
  it("이름이 비어 있으면 Agent C 마이홈을 쓴다", () => {
    const brand = readSiteBrand({});
    expect(brand.brandName).toBe("Agent C 마이홈");
    expect(DEFAULT_BRAND_NAME).toBe("Agent C 마이홈");
    expect(brand.seoTitle).toContain("Agent C 마이홈");
    expect(brand.seoTitle).not.toContain("Clipwise");
  });

  it("설정한 이름을 화면과 탭 제목에 쓴다", () => {
    const brand = readSiteBrand({ NEXT_PUBLIC_BRAND_NAME: "초록 기록" });
    expect(brand.brandName).toBe("초록 기록");
    expect(brand.seoTitle.startsWith("초록 기록")).toBe(true);
    expect(brand.seoTitle).not.toBe("Clipwise");
  });

  it("로고가 없으면 로고 주소를 비운다", () => {
    expect(readSiteBrand({ NEXT_PUBLIC_BRAND_NAME: "초록 기록" }).logoUrl).toBeNull();
  });
});
