import type { SiteRole } from "./roles";
import { isSiteRole } from "./roles";

export type LoginDecision =
  | { allow: true; action: "create-representative" }
  | { allow: true; action: "update-existing" }
  | { allow: true; action: "accept-invite"; inviteId: string; role: SiteRole }
  | { allow: false; reason: "no-email" | "wrong-provider" | "deleted" | "suspended" | "not-invited" | "invite-expired" };

export function decideLogin(input: {
  provider: string | undefined;
  email: string | null;
  existing: { status: string } | null;
  memberCount: number;
  pendingInvite: { id: string; role: string; expiresAt: string; status: string } | null;
  now?: Date;
}): LoginDecision {
  if (input.provider !== "google" && input.provider !== "dev") return { allow: false, reason: "wrong-provider" };
  if (!input.email) return { allow: false, reason: "no-email" };
  if (input.existing?.status === "deleted") return { allow: false, reason: "deleted" };
  if (input.existing?.status === "suspended") return { allow: false, reason: "suspended" };
  if (input.existing?.status === "active") return { allow: true, action: "update-existing" };
  if (input.memberCount === 0) return { allow: true, action: "create-representative" };
  const invite = input.pendingInvite;
  if (!invite || invite.status !== "pending" || !isSiteRole(invite.role)) return { allow: false, reason: "not-invited" };
  const now = input.now ?? new Date();
  if (new Date(invite.expiresAt).getTime() <= now.getTime()) return { allow: false, reason: "invite-expired" };
  return { allow: true, action: "accept-invite", inviteId: invite.id, role: invite.role };
}

export function loginDeniedPath(reason: Exclude<LoginDecision, { allow: true }>["reason"]): string {
  return `/login?reason=${reason}`;
}
