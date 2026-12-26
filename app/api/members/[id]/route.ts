import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { MemberError } from "@/lib/members/member-error";
import { changeMemberRole, disconnectMemberAgent, reactivateMember, suspendMember } from "@/lib/members/member-service";
import { SITE_ROLES } from "@/lib/members/roles";

const patchSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("role"), siteRole: z.enum(SITE_ROLES) }),
  z.object({ action: z.literal("suspend"), handoffToUserId: z.string().uuid() }),
  z.object({ action: z.literal("reactivate") }),
  z.object({ action: z.literal("disconnect") }),
]);

function memberError(error: unknown) {
  if (error instanceof MemberError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  return NextResponse.json({ error: "구성원 요청을 처리하지 못했습니다.", code: "STORAGE_ERROR" }, { status: 503 });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const { id } = await context.params;
  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "요청 내용을 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    if (parsed.data.action === "role") return NextResponse.json(await changeMemberRole(auth.userId, id, parsed.data.siteRole));
    if (parsed.data.action === "suspend") return NextResponse.json(await suspendMember(auth.userId, id, parsed.data.handoffToUserId));
    if (parsed.data.action === "reactivate") return NextResponse.json(await reactivateMember(auth.userId, id));
    return NextResponse.json(await disconnectMemberAgent(auth.userId, id));
  } catch (error) {
    return memberError(error);
  }
}
