import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { loadSiteBrand } from "@/lib/branding/site-settings";
import { loadMember } from "@/lib/members/active-user";
import { runSetupAction } from "@/lib/setup/setup-action";

export async function POST(request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const result = await runSetupAction(await loadMember(auth.userId), await request.json().catch(() => null), {
    brandName: async () => (await loadSiteBrand()).brandName,
  });
  return NextResponse.json(result.body, { status: result.status });
}
