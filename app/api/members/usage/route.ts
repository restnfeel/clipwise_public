import { NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { MemberError } from "@/lib/members/member-error";
import { listMemberUsage } from "@/lib/members/member-usage";

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    return NextResponse.json({ usage: await listMemberUsage(auth.userId) });
  } catch (error) {
    if (error instanceof MemberError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    return NextResponse.json({ error: "이용 현황을 불러오지 못했습니다.", code: "STORAGE_ERROR" }, { status: 503 });
  }
}
