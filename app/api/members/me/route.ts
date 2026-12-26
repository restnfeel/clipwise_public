import { NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { loadMember } from "@/lib/members/active-user";

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const member = await loadMember(auth.userId);
  if (!member || member.status !== "active") return NextResponse.json({ error: "로그인이 필요합니다.", code: "UNAUTHORIZED" }, { status: 401 });
  return NextResponse.json({ siteRole: member.siteRole });
}
