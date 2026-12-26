"use client";

import { useCwBranding } from "@/components/cw/CwBrandingProvider";

/** 저장한 로고가 있으면 로고를, 없으면 원래 아이콘을 보여 준다. */
export function BrandMark({ children }: { children: React.ReactNode }) {
  const { logoUrl } = useCwBranding();
  // eslint-disable-next-line @next/next/no-img-element
  return logoUrl ? <img src={logoUrl} alt="" className="h-8 w-8 shrink-0 rounded-full object-cover" /> : <>{children}</>;
}
