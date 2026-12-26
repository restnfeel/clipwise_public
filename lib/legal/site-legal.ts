import { readSiteBrand } from "../branding/site-brand";

type EnvLike = Record<string, string | undefined>;

export type SiteLegal = {
  brandName: string;
  displayName: string;
  contactLine: string;
  effectiveDateLine: string;
  kakaoEnabled: boolean;
  aiEnabled: boolean;
  analyticsEnabled: boolean;
  missingConfirmations: string[];
  privacyFacts: string[];
};

function trim(value: string | undefined): string {
  return value?.trim() || "";
}

export function readSiteLegal(env: EnvLike = process.env): SiteLegal {
  const brandName = readSiteBrand(env).brandName;
  const operatorName = trim(env.NEXT_PUBLIC_OPERATOR_NAME);
  const contact = trim(env.NEXT_PUBLIC_OPERATOR_CONTACT);
  const effectiveDate = trim(env.NEXT_PUBLIC_POLICY_EFFECTIVE_DATE);
  const displayName = operatorName || (trim(env.NEXT_PUBLIC_BRAND_NAME) ? `${brandName} 운영자` : "이 사이트 운영자");
  const missingConfirmations: string[] = [];
  if (!operatorName) missingConfirmations.push("운영자 이름");
  if (!contact) missingConfirmations.push("문의 연락처");
  if (!effectiveDate) missingConfirmations.push("약관·개인정보 안내 시행일");

  return {
    brandName,
    displayName,
    contactLine: contact ? `문의: ${contact}` : "문의 연락처는 아직 등록되지 않았습니다.",
    effectiveDateLine: effectiveDate ? `시행일: ${effectiveDate}` : "시행일은 운영자가 확인한 뒤 표시됩니다.",
    kakaoEnabled: Boolean(trim(env.KAKAO_CLIENT_ID) && trim(env.KAKAO_CLIENT_SECRET)),
    aiEnabled: Boolean(trim(env.OPENROUTER_API_KEY) || trim(env.OPENAI_API_KEY)),
    analyticsEnabled: Boolean(trim(env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID)),
    missingConfirmations,
    privacyFacts: [
      "로그인하면 이메일, 이름, 프로필 사진, 로그인 제공자 식별자를 이 사이트의 데이터베이스에 저장합니다.",
      "탈퇴하면 다시 로그인할 수 없고, 이름과 이메일은 탈퇴 기록에 남습니다. 지식 공간의 글과 원본은 탈퇴만으로 지워지지 않습니다.",
      "Tiro를 연결하면 API 키는 암호화해 저장하고, 가져온 노트와 지식 카드를 저장합니다.",
      "공개로 표시한 글은 로그인 없이 볼 수 있습니다.",
      "MCP 연결 키는 해시만 저장하고, 연결한 AI 에이전트는 허용된 범위의 지식을 읽을 수 있습니다.",
    ],
  };
}
