export const SITE_ROLES = ["representative", "admin", "staff"] as const;
export type SiteRole = (typeof SITE_ROLES)[number];

export const ROLE_LABEL: Record<SiteRole, string> = {
  representative: "대표",
  admin: "관리자",
  staff: "구성원",
};

export function isSiteRole(value: unknown): value is SiteRole {
  return value === "representative" || value === "admin" || value === "staff";
}

export function canManageMembers(role: SiteRole): boolean {
  return role === "representative" || role === "admin";
}

export function canInviteRole(actor: SiteRole, invited: SiteRole): boolean {
  if (actor === "representative") return true;
  if (actor === "admin") return invited === "staff";
  return false;
}

export function canSuspendMember(actor: SiteRole, target: SiteRole): boolean {
  if (actor === "representative") return true;
  if (actor === "admin") return target === "staff";
  return false;
}

export function canChangeRole(actor: SiteRole): boolean {
  return actor === "representative";
}

export function canDisconnectAgent(actor: SiteRole, target: SiteRole, self: boolean): boolean {
  if (self) return true;
  if (actor === "representative") return true;
  if (actor === "admin") return target === "staff";
  return false;
}

export function wouldRemoveLastRepresentative(input: {
  targetRole: SiteRole;
  nextRole?: SiteRole;
  suspending?: boolean;
  activeRepresentativeCount: number;
}): boolean {
  if (input.targetRole !== "representative") return false;
  if (input.activeRepresentativeCount > 1) return false;
  if (input.suspending) return true;
  return Boolean(input.nextRole && input.nextRole !== "representative");
}
