import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { ArchiveError, archiveStatusFor, publishToArchive, unpublishFromArchive } from "@/lib/knowledge/archive/archive-server";
import { archiveAccess, saveHomeSection } from "@/lib/knowledge/archive/archive-access";

type Params = { params: Promise<{ id: string }> };

function failure(error: unknown) {
  if (error instanceof ArchiveError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  console.error("[knowledge-archive] 처리 실패", error instanceof Error ? error.message : error);
  return NextResponse.json({ error: "아카이브 처리에 실패했습니다." }, { status: 500 });
}

async function userOrError() {
  const auth = await requireApiUserId();
  return isApiAuthError(auth) ? auth.error : auth.userId;
}

export async function POST(_request: NextRequest, { params }: Params) {
  const userId = await userOrError();
  if (typeof userId !== "string") return userId;
  const { id } = await params;
  try {
    const access = await archiveAccess(userId, id);
    return NextResponse.json({ archive: await publishToArchive(id, access.workspaceIds, access.userId) });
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
