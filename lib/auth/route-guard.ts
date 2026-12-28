import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { getUserIdFromSession } from "@/lib/auth-utils";
import { loadMember } from "@/lib/members/active-user";
import { canManageMembers } from "@/lib/members/roles";

/**
 * 인증 필요 가드. 세션이 있어도 중지·탈퇴 계정은 관리 화면에 들어가지 못한다.
 */
export async function requireAuth() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const userId = await getUserIdFromSession();
  if (!userId) {
    redirect("/login?reason=blocked");
  }

  return session;
}

/**
 * 관리 화면 가드. 대표·관리자가 아니면 대시보드로 돌려보낸다.
 */
export async function requireManager() {
  await requireAuth();
  const userId = await getUserIdFromSession();
  const member = userId ? await loadMember(userId) : null;
  if (!member || !canManageMembers(member.siteRole)) {
    redirect("/dashboard");
  }
}
