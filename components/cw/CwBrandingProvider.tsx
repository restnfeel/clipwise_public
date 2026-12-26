"use client";

import { createContext, useContext, useEffect, useMemo } from "react";
import { readSiteBrand, type SiteBrand } from "@/lib/branding/site-brand";

export type ClientBranding = {
  brandName: string;
  tagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  themeDefault: "light" | "dark";
  seoTitle: string;
  seoDescription: string;
  footerText: string;
  contactEmail: string | null;
};

function toClient(siteBrand: SiteBrand): ClientBranding {
  return {
    brandName: siteBrand.brandName,
    tagline: siteBrand.tagline,
    logoUrl: siteBrand.logoUrl,
    faviconUrl: null,
    primaryColor: "#ff385c",
    secondaryColor: "#e00b41",
    themeDefault: "light",
    seoTitle: siteBrand.seoTitle,
    seoDescription: siteBrand.seoDescription,
    footerText: siteBrand.footerText,
    contactEmail: null,
  };
}
const DEFAULTS = toClient(readSiteBrand());
const Context = createContext<ClientBranding>(DEFAULTS);

export function CwBrandingProvider({ children, brand }: { children: React.ReactNode; brand: SiteBrand }) {
  const branding = useMemo(() => toClient(brand), [brand]);
  useEffect(() => {
    document.documentElement.style.setProperty("--cw-accent", branding.primaryColor);
    document.documentElement.style.setProperty("--cw-accent-active", branding.secondaryColor);
    if (branding.faviconUrl) document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute("href", branding.faviconUrl);
  }, [branding]);
  return <Context.Provider value={branding}>{children}</Context.Provider>;
}

export function useCwBranding() { return useContext(Context); }
