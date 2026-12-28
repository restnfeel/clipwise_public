import { describe, expect, it } from "vitest";
import { coverTitle, coverTitleSize, postCoverStyle } from "./post-cover";

describe("블로그 글자 표지", () => {
  it("같은 글은 늘 같은 표지 모양을 쓴다", () => {
    expect(postCoverStyle("post-1")).toEqual(postCoverStyle("post-1"));
  });

  it("여러 글에 서로 다른 색이 나뉜다", () => {
    const hues = new Set(Array.from({ length: 30 }, (_, i) => postCoverStyle(`post-${i}`).hue));
    expect(hues.size).toBeGreaterThan(3);
  });

  it("짧은 제목은 그대로 둔다", () => {
    expect(coverTitle("  회의록   정리법 ")).toBe("회의록 정리법");
  });

  it("긴 한글 제목은 낱말 경계에서 줄인다", () => {
    const title = coverTitle("작은 회사가 업무 지식을 모으고 나누는 방법을 처음부터 끝까지 차근차근 정리한 안내서", 30);
    expect(title).toBe("작은 회사가 업무 지식을 모으고 나누는 방법을…");
  });

  it("띄어쓰기 없는 긴 제목도 정해진 길이로 줄인다", () => {
    expect(Array.from(coverTitle("가".repeat(80), 20))).toHaveLength(20);
  });

  it("긴 제목은 작은 글자를 쓴다", () => {
    expect(coverTitleSize("가".repeat(40))).toBe("sm");
  });
});
