import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { proposalErrorResponse } from "@/lib/home/proposal-http";
import { cancelHomeUpdate } from "@/lib/work-cards/work-card-service";
import { workCardDeps } from "@/lib/work-cards/work-card-store";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "요청을 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    return NextResponse.json({ request: await cancelHomeUpdate(workCardDeps, auth.userId, id.data) });
  } catch (error) {
    return proposalErrorResponse(error);
  }
}
