export type PostCoverPattern = "circle" | "stripes" | "dots" | "corner";
export type PostCoverStyle = { hue: number; strength: number; pattern: PostCoverPattern };

const HUES = [0, 40, 95, 150, 200, 245, 290];
const PATTERNS: PostCoverPattern[] = ["circle", "stripes", "dots", "corner"];

function hash(value: string) {
  let result = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    result ^= value.charCodeAt(i);
    result = Math.imul(result, 16777619);
  }
  return result >>> 0;
}

/** 같은 글은 늘 같은 색과 무늬를 쓴다. */
export function postCoverStyle(seed: string): PostCoverStyle {
  const value = hash(seed);
  return {
    hue: HUES[value % HUES.length],
    strength: 14 + ((value >>> 8) % 3) * 4,
    pattern: PATTERNS[(value >>> 16) % PATTERNS.length],
  };
}

/** 긴 제목은 낱말 경계에서 줄인다. */
export function coverTitle(title: string, max = 48) {
  const chars = Array.from(title.replace(/\s+/g, " ").trim());
  if (chars.length <= max) return chars.join("");
  const cut = chars.slice(0, max - 1).join("");
  const space = cut.lastIndexOf(" ");
  const kept = space >= max * 0.6 ? cut.slice(0, space) : cut;
  return `${kept.replace(/[\s,.:;·-]+$/, "")}…`;
}

/** 제목이 길수록 글자를 줄인다. */
export function coverTitleSize(title: string): "lg" | "md" | "sm" {
  const length = Array.from(title).length;
  if (length <= 18) return "lg";
  if (length <= 32) return "md";
  return "sm";
}
