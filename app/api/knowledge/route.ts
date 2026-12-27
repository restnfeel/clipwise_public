import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { createKnowledgeFromTiroNote, listKnowledgeItems } from "@/lib/knowledge/knowledge-service";
import { workspaceIdsForUser } from "@/lib/connector/workspace-scope";
import { archiveStatusFor } from "@/lib/knowledge/archive/archive-server";
import { knowledgeReadAccess } from "@/lib/knowledge/knowledge-access";
import { attachKnowledgeAuthors, createWorkKnowledge, KnowledgeWriteError } from "@/lib/knowledge/knowledge-write";
import { knowledgeSourceLabel, searchKnowledgeResult } from "@/lib/knowledge/work-knowledge";
import { presentKnowledgeForViewer } from "@/lib/knowledge/share-knowledge-rules";

export async function GET(request: NextRequest) {
  const auth = await requireApiUserId(); if (isApiAuthError(auth)) return auth.error;
  try {
    const access = await knowledgeReadAccess(auth.userId);
    const params = request.nextUrl.searchParams;
    const category = params.get("category");
    const query = params.get("q") || undefined;
    const items = await attachKnowledgeAuthors(await listKnowledgeItems({
      workspaceIds: access.workspaceIds,
      includeCompany: access.includeCompany,
      query,
      status: params.get("status") || undefined,
      limit: Number(params.get("limit") || 30),
      // 지식함 화면의 표는 전체를 정렬·페이지 나눔해야 해서 상한을 넓힌다. MCP 등 다른 호출은 100건 그대로다.
      maxLimit: 1000,
      categoryId: category === "none" || (category && /^[0-9a-f-]{36}$/i.test(category)) ? category : undefined,
      tag: params.get("tag") || undefined,
    }), access.canViewStaff);
    const viewed = presentKnowledgeForViewer(items, { userId: auth.userId, canViewStaff: access.canViewStaff, ownWorkspaceIds: access.ownWorkspaceIds });
    const archive = await archiveStatusFor(viewed.map((item) => String(item.id)));
    const mapped = viewed.map((item) => ({
      ...item,
      sourceLabel: knowledgeSourceLabel(typeof item.source_system === "string" ? item.source_system : null),
      archive: archive.get(String(item.id)) || null,
      owned: typeof item.workspace_id === "string" && access.ownWorkspaceIds.includes(item.workspace_id),
    }));
    const search = searchKnowledgeResult(query, mapped);
    return NextResponse.json({ items: mapped, message: "message" in search ? search.message : undefined });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "지식 목록을 읽지 못했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireApiUserId(); if (isApiAuthError(auth)) return auth.error;
  const body = await request.json().catch(() => null) as { sourceNoteId?: unknown; title?: unknown; body?: unknown; type?: unknown; acknowledgeSecret?: unknown } | null;
  try {
    if (typeof body?.title === "string" || typeof body?.body === "string") {
      const item = await createWorkKnowledge({
        userId: auth.userId,
        title: typeof body.title === "string" ? body.title : "",
        body: typeof body?.body === "string" ? body.body : "",
        type: typeof body?.type === "string" ? body.type : undefined,
        source: "web",
        acknowledgeSecret: body?.acknowledgeSecret === true,
      });
      return NextResponse.json({ item }, { status: 201 });
    }
    if (typeof body?.sourceNoteId !== "string") return NextResponse.json({ error: "제목과 내용이 필요합니다.", code: "INVALID_INPUT" }, { status: 400 });
    const workspaceIds = await workspaceIdsForUser(auth.userId);
    if (!workspaceIds[0]) return NextResponse.json({ error: "개인 workspace가 설정되지 않았습니다." }, { status: 503 });
    const item = await createKnowledgeFromTiroNote(body.sourceNoteId, workspaceIds[0], auth.userId);
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    if (error instanceof KnowledgeWriteError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    return NextResponse.json({ error: error instanceof Error ? error.message : "지식화에 실패했습니다." }, { status: 500 });
  }
}
