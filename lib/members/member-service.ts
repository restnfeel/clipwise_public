import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase";
import { sendInviteMail } from "@/lib/mail/invite-mail";
import { loadSiteBrand } from "@/lib/branding/site-settings";
import { ensurePersonalWorkspace } from "@/lib/connector/workspace-scope";
import { MemberError } from "./member-error";
import { loadMember, type ActiveMember } from "./active-user";
import {
  canChangeRole,
  canDisconnectAgent,
  canInviteRole,
  canManageMembers,
  canSuspendMember,
  isSiteRole,
  wouldRemoveLastRepresentative,
  type SiteRole,
} from "./roles";

const INVITE_DAYS = 7;

export type MemberListItem = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  siteRole: SiteRole;
};

export type InviteListItem = {
  id: string;
  email: string;
  siteRole: SiteRole;
  expiresAt: string;
};

function hashToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function appBaseUrl() {
  return process.env.NEXTAUTH_URL?.trim().replace(/\/$/, "") || "http://localhost:3000";
}

async function requireManager(userId: string): Promise<ActiveMember> {
  const actor = await loadMember(userId);
  if (!actor || actor.status !== "active") throw new MemberError("UNAUTHORIZED", "로그인이 필요합니다.", 401);
  if (!canManageMembers(actor.siteRole)) throw new MemberError("FORBIDDEN", "구성원 관리는 대표와 관리자만 할 수 있습니다.", 403);
  return actor;
}

async function countActiveRepresentatives() {
  const { count, error } = await supabaseAdmin.from("users").select("id", { count: "exact", head: true }).eq("status", "active").eq("site_role", "representative");
  if (error) throw new MemberError("STORAGE_ERROR", "대표 수를 확인하지 못했습니다.", 503);
  return count ?? 0;
}

async function revokeAgentAccess(userId: string) {
  const now = new Date().toISOString();
  await supabaseAdmin.from("cw_mcp_access_keys").update({ revoked_at: now }).eq("user_id", userId).is("revoked_at", null);
  await supabaseAdmin.from("cw_mcp_sessions").update({ revoked_at: now }).eq("user_id", userId).is("revoked_at", null);
}

export async function listMembers(actorId: string) {
  await requireManager(actorId);
  const { data, error } = await supabaseAdmin.from("users").select("id,email,name,status,site_role").neq("status", "deleted").order("created_at", { ascending: true });
  if (error) throw new MemberError("STORAGE_ERROR", "구성원 목록을 불러오지 못했습니다.", 503);
  const members = (data || []).flatMap((row) => isSiteRole(row.site_role) ? [{ id: row.id, email: row.email, name: row.name, status: row.status, siteRole: row.site_role }] : []);
  const { data: invites, error: inviteError } = await supabaseAdmin.from("cw_member_invites").select("id,email,site_role,expires_at").eq("status", "pending").order("created_at", { ascending: false });
  if (inviteError) throw new MemberError("STORAGE_ERROR", "초대 목록을 불러오지 못했습니다.", 503);
  return {
    members,
    invites: (invites || []).flatMap((row) => isSiteRole(row.site_role) ? [{ id: row.id, email: row.email, siteRole: row.site_role, expiresAt: row.expires_at }] : []),
  };
}

export async function inviteMember(actorId: string, input: { email: string; siteRole: SiteRole }) {
  const actor = await requireManager(actorId);
  if (!canInviteRole(actor.siteRole, input.siteRole)) throw new MemberError("FORBIDDEN", "이 역할로는 초대할 수 없습니다.", 403);
  const email = input.email.trim().toLowerCase();
  const { data: existing } = await supabaseAdmin.from("users").select("id,status").eq("email", email).maybeSingle();
  if (existing?.status === "active") throw new MemberError("CONFLICT", "이미 구성원인 이메일입니다.", 409);
  if (existing?.status === "suspended") throw new MemberError("CONFLICT", "중지된 계정입니다. 다시 사용으로 켜 주세요.", 409);
  if (existing?.status === "deleted") throw new MemberError("CONFLICT", "탈퇴한 계정은 다시 초대할 수 없습니다.", 409);

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 24 * 60 * 60_000).toISOString();
  await supabaseAdmin.from("cw_member_invites").update({ status: "revoked", updated_at: new Date().toISOString() }).eq("email", email).eq("status", "pending");
  const { data: invite, error } = await supabaseAdmin.from("cw_member_invites").insert({
    email,
    site_role: input.siteRole,
    token_hash: hashToken(token),
    invited_by: actor.id,
    status: "pending",
    expires_at: expiresAt,
  }).select("id,email,site_role,expires_at").single();
  if (error || !invite) throw new MemberError("STORAGE_ERROR", "초대를 저장하지 못했습니다.", 503);

  const brand = await loadSiteBrand();
  const mail = await sendInviteMail({
    to: email,
    inviteUrl: `${appBaseUrl()}/invite?token=${token}`,
    brandName: brand.brandName,
  });
  return { invite, mailSent: mail.sent, mailCode: mail.sent ? null : mail.code };
}

export async function changeMemberRole(actorId: string, targetId: string, nextRole: SiteRole) {
  const actor = await requireManager(actorId);
  if (!canChangeRole(actor.siteRole)) throw new MemberError("FORBIDDEN", "역할 변경은 대표만 할 수 있습니다.", 403);
  const target = await loadMember(targetId);
  if (!target || target.status === "deleted") throw new MemberError("NOT_FOUND", "구성원을 찾을 수 없습니다.", 404);
  if (wouldRemoveLastRepresentative({
    targetRole: target.siteRole,
    nextRole,
    activeRepresentativeCount: await countActiveRepresentatives(),
  })) throw new MemberError("LAST_REPRESENTATIVE", "대표는 최소 한 명이 남아야 합니다.", 409);
  const { error } = await supabaseAdmin.from("users").update({ site_role: nextRole, updated_at: new Date().toISOString() }).eq("id", targetId);
  if (error) throw new MemberError("STORAGE_ERROR", "역할을 바꾸지 못했습니다.", 503);
  return { ok: true };
}

export async function suspendMember(actorId: string, targetId: string, handoffToUserId: string) {
  const actor = await requireManager(actorId);
  const target = await loadMember(targetId);
  if (!target || target.status === "deleted") throw new MemberError("NOT_FOUND", "구성원을 찾을 수 없습니다.", 404);
  if (!canSuspendMember(actor.siteRole, target.siteRole)) throw new MemberError("FORBIDDEN", "이 계정은 중지할 수 없습니다.", 403);
  if (target.status === "suspended") throw new MemberError("CONFLICT", "이미 중지된 계정입니다.", 409);
  if (wouldRemoveLastRepresentative({
    targetRole: target.siteRole,
    suspending: true,
    activeRepresentativeCount: await countActiveRepresentatives(),
  })) throw new MemberError("LAST_REPRESENTATIVE", "마지막 대표 계정은 중지할 수 없습니다.", 409);

  const successor = await loadMember(handoffToUserId);
  if (!successor || successor.status !== "active" || successor.id === target.id) {
    throw new MemberError("INVALID_INPUT", "업무를 이어받을 구성원을 골라 주세요.", 400);
  }

  const { error } = await supabaseAdmin.from("users").update({ status: "suspended", updated_at: new Date().toISOString() }).eq("id", targetId);
  if (error) throw new MemberError("STORAGE_ERROR", "계정을 중지하지 못했습니다.", 503);
  await revokeAgentAccess(targetId);

  const workspaceId = await ensurePersonalWorkspace(targetId);
  const { error: membershipError } = await supabaseAdmin.from("cw_workspace_memberships").upsert({
    workspace_id: workspaceId,
    user_id: successor.id,
    role: "editor",
  }, { onConflict: "workspace_id,user_id" });
  if (membershipError) throw new MemberError("STORAGE_ERROR", "업무 지식을 넘기지 못했습니다.", 503);
  const { error: handoffError } = await supabaseAdmin.from("cw_knowledge_handoffs").upsert({
    from_user_id: targetId,
    to_user_id: successor.id,
    created_by: actor.id,
  }, { onConflict: "from_user_id,to_user_id" });
  if (handoffError) throw new MemberError("STORAGE_ERROR", "업무 인계 기록을 저장하지 못했습니다.", 503);
  return { ok: true };
}

export async function reactivateMember(actorId: string, targetId: string) {
  const actor = await requireManager(actorId);
  const target = await loadMember(targetId);
  if (!target || target.status === "deleted") throw new MemberError("NOT_FOUND", "구성원을 찾을 수 없습니다.", 404);
  if (!canSuspendMember(actor.siteRole, target.siteRole)) throw new MemberError("FORBIDDEN", "이 계정은 다시 켤 수 없습니다.", 403);
  if (target.status !== "suspended") throw new MemberError("CONFLICT", "중지된 계정만 다시 켤 수 있습니다.", 409);
  const { error } = await supabaseAdmin.from("users").update({ status: "active", updated_at: new Date().toISOString() }).eq("id", targetId);
  if (error) throw new MemberError("STORAGE_ERROR", "계정을 다시 켜지 못했습니다.", 503);
  return { ok: true };
}

export async function disconnectMemberAgent(actorId: string, targetId: string) {
  const actor = await loadMember(actorId);
  if (!actor || actor.status !== "active") throw new MemberError("UNAUTHORIZED", "로그인이 필요합니다.", 401);
  const target = await loadMember(targetId);
  if (!target || target.status === "deleted") throw new MemberError("NOT_FOUND", "구성원을 찾을 수 없습니다.", 404);
  if (!canDisconnectAgent(actor.siteRole, target.siteRole, actor.id === target.id)) {
    throw new MemberError("FORBIDDEN", "이 연결은 끊을 수 없습니다.", 403);
  }
  await revokeAgentAccess(targetId);
  return { ok: true };
}

export async function peekInvite(token: string) {
  const { data } = await supabaseAdmin.from("cw_member_invites").select("email,site_role,status,expires_at").eq("token_hash", hashToken(token)).maybeSingle();
  if (!data || data.status !== "pending" || !isSiteRole(data.site_role)) return null;
  if (new Date(data.expires_at).getTime() <= Date.now()) return null;
  return { email: data.email, siteRole: data.site_role, expiresAt: data.expires_at };
}
