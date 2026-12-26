"use client";

import { createContext, useContext, useEffect } from "react";
import { readSiteBrand } from "@/lib/branding/site-brand";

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

const siteBrand = readSiteBrand();

const DEFAULTS: ClientBranding = {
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
const Context = createContext<ClientBranding>(DEFAULTS);

export function CwBrandingProvider({ children }: { children: React.ReactNode }) {
  const branding = DEFAULTS;
  useEffect(() => {
    document.documentElement.style.setProperty("--cw-accent", branding.primaryColor);
    document.documentElement.style.setProperty("--cw-accent-active", branding.secondaryColor);
    if (branding.faviconUrl) document.querySelector<HTMLLinkElement>('link[rel="icon"]')?.setAttribute("href", branding.faviconUrl);
    document.title = branding.seoTitle;
  }, [branding]);
  return <Context.Provider value={branding}>{children}</Context.Provider>;
}

export function useCwBranding() { return useContext(Context); }
