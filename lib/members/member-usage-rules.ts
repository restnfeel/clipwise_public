import { canManageMembers, type SiteRole } from "./roles";

export function canViewMemberUsage(role: SiteRole | null): boolean {
  return Boolean(role && canManageMembers(role));
}

export function latestActivityAt(values: Array<string | null | undefined>): string | null {
  const times = values.filter((value): value is string => typeof value === "string" && value.length > 0);
  if (!times.length) return null;
  return times.reduce((latest, value) => (value > latest ? value : latest));
}

export function usageVisibleMembers<T extends { siteRole: SiteRole }>(members: T[]): T[] {
  return members.filter((member) => member.siteRole === "staff");
}
