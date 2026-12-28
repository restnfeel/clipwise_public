import type { CSSProperties } from "react";
import { coverTitle, coverTitleSize, postCoverStyle, type PostCoverPattern } from "@/lib/blog/post-cover";

const tint = (ratio: number) => `color-mix(in srgb, var(--cw-accent) ${ratio}%, transparent)`;

const PATTERN: Record<PostCoverPattern, CSSProperties> = {
  circle: { backgroundImage: `radial-gradient(circle at 100% 0%, ${tint(22)} 0 38%, transparent 38.5%)` },
  stripes: { backgroundImage: `repeating-linear-gradient(135deg, ${tint(14)} 0 2px, transparent 2px 14px)` },
  dots: { backgroundImage: `radial-gradient(${tint(32)} 1.5px, transparent 2px)`, backgroundSize: "16px 16px" },
  corner: { backgroundImage: `linear-gradient(315deg, ${tint(22)} 0 28%, transparent 28.2%)` },
};

const SIZE = {
  lg: "text-2xl",
  md: "text-xl",
  sm: "text-lg",
};
const FEATURED_SIZE = {
  lg: "text-3xl md:text-4xl",
  md: "text-2xl md:text-4xl",
  sm: "text-xl md:text-3xl",
};

type PostCoverProps = { seed: string; title: string; category: string; featured?: boolean };

/** 이미지가 없는 글에 쓰는 글자 표지. 글자색은 카드에서 물려받는다. */
export function PostCover({ seed, title, category, featured = false }: PostCoverProps) {
  const style = postCoverStyle(seed);
  const shown = coverTitle(title, featured ? 64 : 44);
  const size = (featured ? FEATURED_SIZE : SIZE)[coverTitleSize(shown)];
  return (
    <div className={`relative isolate flex flex-col justify-between gap-4 overflow-hidden p-5 ${featured ? "min-h-52 md:min-h-64 md:p-8" : "min-h-44"}`}>
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{ backgroundColor: `color-mix(in srgb, var(--cw-accent) ${style.strength}%, var(--cw-panel))`, filter: `hue-rotate(${style.hue}deg)` }}
      >
        <div className="absolute inset-0 [mask-image:linear-gradient(to_left,black,transparent_70%)]" style={PATTERN[style.pattern]} />
      </div>
      <span className="max-w-full self-start truncate rounded-full bg-[var(--cw-panel)] px-3 py-1 text-xs font-semibold">{category}</span>
      <h2 title={title} className={`line-clamp-3 break-keep font-serif font-semibold leading-snug [overflow-wrap:anywhere] ${featured ? "max-w-3xl" : ""} ${size}`}>
        {shown === title ? title : <><span aria-hidden>{shown}</span><span className="sr-only">{title}</span></>}
      </h2>
    </div>
  );
}
