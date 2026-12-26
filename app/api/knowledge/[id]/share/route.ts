import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { removeFromCompanyKnowledge, shareErrorResponse } from "@/lib/knowledge/share-knowledge";

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUserId(); if (isApiAuthError(auth)) return auth.error;
  const { id } = await params;
  try {
    return NextResponse.json(await removeFromCompanyKnowledge(auth.userId, id));
  } catch (error) {
    const failed = shareErrorResponse(error);
    return NextResponse.json({ error: failed.error, code: failed.code }, { status: failed.status });
  }
}
