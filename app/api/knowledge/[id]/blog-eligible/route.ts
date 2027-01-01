import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { setBlogPublishEligible } from "@/lib/knowledge/blog-publish-service";
import { blogPublishStore } from "@/lib/knowledge/blog-publish-store";
import { blogPublishErrorResponse } from "@/lib/knowledge/publish-to-blog";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { eligible?: unknown } | null;
  if (typeof body?.eligible !== "boolean") return NextResponse.json({ error: "표시 여부가 필요합니다.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    const item = await setBlogPublishEligible(auth.userId, id, body.eligible, blogPublishStore);
    return NextResponse.json({ item: { id: item.id, blog_publish_eligible: item.blog_publish_eligible === true } });
  } catch (error) {
    const failed = blogPublishErrorResponse(error);
    return NextResponse.json({ error: failed.error, code: failed.code }, { status: failed.status });
  }
}
