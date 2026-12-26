"use client";

import { SessionProvider } from "next-auth/react";
import { NoticeLayer } from "@/components/ui/NoticeLayer";
import type { SiteBrand } from "@/lib/branding/site-brand";
import { CwBrandingProvider } from "@/components/cw/CwBrandingProvider";

export function Providers({ children, brand }: { children: React.ReactNode; brand: SiteBrand }) {
  return (
    <SessionProvider>
      <CwBrandingProvider brand={brand}>
        {children}
        <NoticeLayer />
      </CwBrandingProvider>
    </SessionProvider>
  );
}
