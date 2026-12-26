import { supabaseAdmin } from "@/lib/supabase";
import { decideLogin, loginDeniedPath, type LoginDecision } from "./login-access";
import { isSiteRole } from "./roles";

type LoginUser = {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
};

async function findExisting(providerId: string, email: string) {
  const { data: byProvider } = await supabaseAdmin.from("users").select("id,status,site_role").eq("google_id", providerId).maybeSingle();
  if (byProvider) return byProvider;
  const { data: byEmail } = await supabaseAdmin.from("users").select("id,status,site_role").eq("email", email).maybeSingle();
  return byEmail;
}

export async function completeMemberLogin(input: {
  provider: string | undefined;
  providerId: string;
  user: LoginUser;
}): Promise<true | false | string> {
  const email = input.user.email?.trim().toLowerCase() ?? null;
  const existing = email ? await findExisting(input.providerId, email) : null;
  const { count } = await supabaseAdmin.from("users").select("id", { count: "exact", head: true }).neq("status", "deleted");
  const { data: invite } = email
    ? await supabaseAdmin.from("cw_member_invites").select("id,site_role,expires_at,status").eq("email", email).eq("status", "pending").order("created_at", { ascending: false }).limit(1).maybeSingle()
    : { data: null };

  const decision: LoginDecision = decideLogin({
    provider: input.provider,
    email,
    existing: existing ? { status: existing.status } : null,
    memberCount: count ?? 0,
    pendingInvite: invite ? { id: invite.id, role: invite.site_role, expiresAt: invite.expires_at, status: invite.status } : null,
  });

  if (!decision.allow) return loginDeniedPath(decision.reason);
  if (!email) return loginDeniedPath("no-email");

  const profile = {
    email,
    name: input.user.name ?? null,
    profile_image: input.user.image ?? null,
    updated_at: new Date().toISOString(),
  };

  if (decision.action === "update-existing" && existing?.id) {
    const { error } = await supabaseAdmin.from("users").update({ ...profile, google_id: input.providerId }).eq("id", existing.id);
    return error ? false : true;
  }

  if (decision.action !== "create-representative" && decision.action !== "accept-invite") return false;
  const siteRole = decision.action === "create-representative" ? "representative" : decision.role;
  if (!isSiteRole(siteRole)) return loginDeniedPath("not-invited");

  const { data: created, error } = await supabaseAdmin.from("users").insert({
    google_id: input.providerId,
    ...profile,
    status: "active",
    site_role: siteRole,
  }).select("id").single();
  if (error || !created) {
    console.error("[auth] 사용자 생성 실패", error?.code);
    return false;
  }

  if (decision.action === "accept-invite") {
    await supabaseAdmin.from("cw_member_invites").update({
      status: "accepted",
      accepted_user_id: created.id,
      updated_at: new Date().toISOString(),
    }).eq("id", decision.inviteId).eq("status", "pending");
  }
  return true;
}
