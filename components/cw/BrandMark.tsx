"use client";

import { useCwBranding } from "@/components/cw/CwBrandingProvider";

/** 저장한 로고가 있으면 로고를 보여 주고, 없으면 아무것도 그리지 않아 이름만 남긴다. */
export function BrandMark({}: { children?: React.ReactNode } = {}) {
  const { logoUrl } = useCwBranding();
  // eslint-disable-next-line @next/next/no-img-element
  return logoUrl ? <img src={logoUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : null;
}
