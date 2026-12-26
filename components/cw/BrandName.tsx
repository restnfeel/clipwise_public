"use client";

import { useCwBranding } from "@/components/cw/CwBrandingProvider";

export function BrandName({ className }: { className?: string }) {
  const { brandName } = useCwBranding();
  return <span className={className}>{brandName}</span>;
}
