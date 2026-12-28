"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BookOpen, ClipboardList, KeyRound, Library, Menu, Mic2, Settings, User, Users, X, Sparkles } from "lucide-react";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { CwAuthNav } from "@/components/cw/CwAuthNav";
import { BrandName } from "@/components/cw/BrandName";
import { menuSections } from "@/lib/members/menu";
import { ROLE_LABEL, isSiteRole, type SiteRole } from "@/lib/members/roles";
const ICONS: Record<string, typeof Menu> = { "/dashboard": Sparkles, "/dashboard/knowledge": Library, "/blog": BookOpen, "/dashboard/profile": User, "/dashboard/sources": Mic2, "/dashboard/mcp": KeyRound, "/dashboard/work-cards": ClipboardList, "/dashboard/members": Users, "/dashboard/settings": Settings };
const VISITOR = [{ title: "", items: [{ href: "/blog", label: "블로그" }] }];

export function CwMobileNav() {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<SiteRole | null>(null);
  const pathname = usePathname();
  const { data: session } = useSession();

  useEffect(() => {
    if (!open || !session) return;
    void fetch("/api/members/me", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => setRole(isSiteRole(body?.siteRole) ? body.siteRole : null))
      .catch(() => setRole(null));
  }, [open, session]);

  const sections = session ? menuSections(role) : VISITOR;

  return <><button type="button" onClick={() => setOpen(true)} className="flex h-9 items-center gap-1.5 border border-[var(--cw-border)] px-2.5 text-xs font-semibold" aria-label="메뉴 열기"><Menu className="h-4 w-4" /> 메뉴</button>{/* 상단 바의 backdrop-blur 안에서는 fixed 가 갇히므로 body 에 그린다. */}{open ? createPortal(<div className="fixed inset-0 z-[100] bg-black/45" onClick={() => setOpen(false)}><aside className="ml-auto flex h-full w-[min(22rem,90vw)] flex-col overflow-y-auto bg-[var(--cw-paper)] p-5 text-[var(--cw-ink)]" onClick={(event) => event.stopPropagation()}><div className="flex items-center justify-between"><BrandName className="font-serif text-xl" /><button type="button" onClick={() => setOpen(false)} aria-label="메뉴 닫기"><X className="h-5 w-5" /></button></div>{session && role ? <p className="mt-2 text-xs text-[var(--cw-muted)]">{ROLE_LABEL[role]}</p> : null}<nav className="mt-6 space-y-6">{sections.map((section) => <div key={section.title} className="space-y-1">{section.title ? <p className="border-b border-[var(--cw-border)] px-4 pb-2 text-[11px] font-bold tracking-[0.2em] text-[var(--cw-accent)]">{section.title}</p> : null}{section.items.map(({ href, label }) => { const Icon = ICONS[href]; const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`); return <Link key={href} href={href} onClick={() => setOpen(false)} className={`flex items-center gap-3 border-l-2 px-4 py-3 text-sm ${active ? "border-[var(--cw-accent)] bg-[var(--cw-panel)] font-semibold" : "border-transparent text-[var(--cw-muted)]"}`}><Icon className="h-4 w-4" /> {label}</Link>; })}</div>)}</nav><div className="mt-auto"><CwAuthNav /></div></aside></div>, document.body) : null}</>;
}
