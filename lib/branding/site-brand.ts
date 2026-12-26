type EnvLike = Record<string, string | undefined>;

export const DEFAULT_BRAND_NAME = "Agent C 마이홈";

export type SiteBrand = {
  brandName: string;
  logoUrl: string | null;
  tagline: string;
  seoTitle: string;
  seoDescription: string;
  footerText: string;
};

function trim(value: string | undefined): string {
  return value?.trim() || "";
}

export function readSiteBrand(env: EnvLike = process.env): SiteBrand {
  const brandName = trim(env.NEXT_PUBLIC_BRAND_NAME) || DEFAULT_BRAND_NAME;
  const tagline = "가져온 기록을 지식으로 정리하고, 필요할 때 다시 찾습니다.";
  return {
    brandName,
    logoUrl: trim(env.NEXT_PUBLIC_BRAND_LOGO_URL) || null,
    tagline,
    seoTitle: `${brandName} - 기록을 지식으로 정리하는 공간`,
    seoDescription: `${brandName}에서 기록을 가져와 지식으로 정리하고, 공개한 글을 보여 줍니다.`,
    footerText: tagline,
  };
}
