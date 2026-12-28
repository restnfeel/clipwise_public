import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { proposalErrorResponse } from "@/lib/home/proposal-http";
import { issueWorkerToken, revokeWorkerToken } from "@/lib/work-cards/work-card-service";
import { workCardDeps } from "@/lib/work-cards/work-card-store";

export async function POST() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    const { token, worker } = await issueWorkerToken(workCardDeps, auth.userId);
    return NextResponse.json({ token, id: worker.id }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return proposalErrorResponse(error);
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return NextResponse.json({ error: "끊을 연결을 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    await revokeWorkerToken(workCardDeps, auth.userId, id.data);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return proposalErrorResponse(error);
  }
}
