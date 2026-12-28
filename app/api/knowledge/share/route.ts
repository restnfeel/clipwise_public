import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { listShareRequests, requestOrPublishCompanyShare, shareErrorResponse } from "@/lib/knowledge/share-knowledge";

const requestSchema = z.object({ itemId: z.string().uuid(), publishToBlog: z.boolean().optional(), confirmedBlog: z.boolean().optional() });

export async function GET() {
  const auth = await requireApiUserId(); if (isApiAuthError(auth)) return auth.error;
  try {
    return NextResponse.json({ requests: await listShareRequests(auth.userId) });
  } catch (error) {
    const failed = shareErrorResponse(error);
    return NextResponse.json({ error: failed.error, code: failed.code }, { status: failed.status });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUserId(); if (isApiAuthError(auth)) return auth.error;
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "공유할 지식을 확인해 주세요.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    return NextResponse.json(await requestOrPublishCompanyShare(auth.userId, parsed.data.itemId, parsed.data.publishToBlog === true, parsed.data.confirmedBlog === true));
  } catch (error) {
    const failed = shareErrorResponse(error);
    return NextResponse.json({ error: failed.error, code: failed.code }, { status: failed.status });
  }
}
