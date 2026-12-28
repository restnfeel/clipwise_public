import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { proposalErrorResponse } from "@/lib/home/proposal-http";
import { reviewHomeProposal, reviewSchema } from "@/lib/home/proposal-service";
import { proposalStore } from "@/lib/home/proposal-store";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const id = z.string().uuid().safeParse((await params).id);
  const body = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!id.success || !body.success) return NextResponse.json({ error: "요청을 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    return NextResponse.json({ proposal: await reviewHomeProposal(proposalStore, auth.userId, id.data, body.data) });
  } catch (error) {
    return proposalErrorResponse(error);
  }
}
