import { canManageMembers, type SiteRole } from "../members/roles";
import type { HomeContent } from "./content";

export function canEditHome(role: SiteRole | null): boolean {
  return Boolean(role && canManageMembers(role));
}

export function canPublishHome(role: SiteRole | null): boolean {
  return role === "representative";
}

export function canPreviewHomeDraft(role: SiteRole | null): boolean {
  return canEditHome(role);
}

export function hasHomeContact(home: Pick<HomeContent, "phone" | "kakaoUrl" | "email">): boolean {
  return Boolean(home.phone.trim() || home.kakaoUrl.trim() || home.email.trim());
}

export function canPostKnowledgeOnHome(input: { role: SiteRole | null; knowledgeScope?: string | null; archived: boolean }): boolean {
  return canEditHome(input.role) && input.knowledgeScope === "company" && input.archived;
}
