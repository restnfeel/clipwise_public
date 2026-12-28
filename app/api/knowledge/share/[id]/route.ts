import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { reviewShareRequest, shareErrorResponse } from "@/lib/knowledge/share-knowledge";

const reviewSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  rejectReason: z.string().max(500).optional(),
  confirmedBlog: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUserId(); if (isApiAuthError(auth)) return auth.error;
  const { id } = await params;
  const parsed = reviewSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "승인 또는 반려를 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    return NextResponse.json(await reviewShareRequest(auth.userId, id, parsed.data.decision, parsed.data.rejectReason, parsed.data.confirmedBlog === true));
  } catch (error) {
    const failed = shareErrorResponse(error);
    return NextResponse.json({ error: failed.error, code: failed.code }, { status: failed.status });
  }
}
