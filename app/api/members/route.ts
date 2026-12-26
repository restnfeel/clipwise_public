import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { MemberError } from "@/lib/members/member-error";
import { inviteMember, listMembers } from "@/lib/members/member-service";
import { SITE_ROLES } from "@/lib/members/roles";

const inviteSchema = z.object({
  email: z.string().trim().email(),
  siteRole: z.enum(SITE_ROLES),
});

function memberError(error: unknown) {
  if (error instanceof MemberError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  return NextResponse.json({ error: "구성원 요청을 처리하지 못했습니다.", code: "STORAGE_ERROR" }, { status: 503 });
}

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    return NextResponse.json(await listMembers(auth.userId));
  } catch (error) {
    return memberError(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const parsed = inviteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "이메일과 역할을 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    const result = await inviteMember(auth.userId, parsed.data);
    return NextResponse.json({
      invite: { id: result.invite.id, email: result.invite.email, siteRole: result.invite.site_role, expiresAt: result.invite.expires_at },
      mailSent: result.mailSent,
      mailCode: result.mailCode,
    }, { status: 201 });
  } catch (error) {
    return memberError(error);
  }
}
