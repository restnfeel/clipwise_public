import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { ArchiveError, archiveStatusFor, unpublishFromArchive } from "@/lib/knowledge/archive/archive-server";
import { archiveAccess, saveHomeSection } from "@/lib/knowledge/archive/archive-access";
import { blogPublishErrorResponse, publishKnowledgeToBlog } from "@/lib/knowledge/publish-to-blog";

type Params = { params: Promise<{ id: string }> };

function failure(error: unknown) {
  const failed = blogPublishErrorResponse(error);
  if (error instanceof ArchiveError || failed.code !== "STORAGE_ERROR") return NextResponse.json({ error: failed.error, code: failed.code, completed: failed.completed }, { status: failed.status });
  console.error("[knowledge-archive] 처리 실패", error instanceof Error ? error.message : error);
  return NextResponse.json({ error: "블로그 처리에 실패했습니다." }, { status: 500 });
}

async function userOrError() {
  const auth = await requireApiUserId();
  return isApiAuthError(auth) ? auth.error : auth.userId;
}

export async function POST(request: NextRequest, { params }: Params) {
  const userId = await userOrError();
  if (typeof userId !== "string") return userId;
  const { id } = await params;
  const body = await request.json().catch(() => null) as { confirmed?: unknown } | null;
  try {
    return NextResponse.json(await publishKnowledgeToBlog(userId, id, body?.confirmed === true));
  } catch (error) { return failure(error); }
}

export async function DELETE(_request: NextRequest, { params }: Params) {
  const userId = await userOrError();
  if (typeof userId !== "string") return userId;
  const { id } = await params;
  try {
    await archiveAccess(userId, id);
    await unpublishFromArchive([id]);
    return NextResponse.json({ archive: (await archiveStatusFor([id])).get(id) || null });
  } catch (error) { return failure(error); }
}

export async function PATCH(request: NextRequest, { params }: Params) {
  const userId = await userOrError();
  if (typeof userId !== "string") return userId;
  const { id } = await params;
  try {
    const access = await archiveAccess(userId, id, true);
    return NextResponse.json({ homeSection: await saveHomeSection(id, access.workspaceIds, await request.json().catch(() => null)) });
  } catch (error) { return failure(error); }
}
