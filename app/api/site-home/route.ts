import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { emptyHome, homeContentSchema } from "@/lib/home/content";
import { canEditHome, canPublishHome } from "@/lib/home/home-access";
import { loadHome } from "@/lib/home/server";
import { loadMember } from "@/lib/members/active-user";
import { supabaseAdmin } from "@/lib/supabase";

async function actorRole(userId: string) {
  const member = await loadMember(userId);
  if (!member || member.status !== "active") return null;
  return member.siteRole;
}

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const role = await actorRole(auth.userId);
  if (!canEditHome(role)) return NextResponse.json({ error: "홍보 홈은 대표와 관리자만 편집할 수 있습니다.", code: "FORBIDDEN" }, { status: 403 });
  return NextResponse.json({ canEdit: true, canPublish: canPublishHome(role), home: (await loadHome()) ?? emptyHome() });
}

export async function PUT(request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const role = await actorRole(auth.userId);
  if (!canEditHome(role)) return NextResponse.json({ error: "홍보 홈은 대표와 관리자만 편집할 수 있습니다.", code: "FORBIDDEN" }, { status: 403 });
  const parsed = homeContentSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "입력값을 확인해 주세요. 카카오톡 주소는 https:// 로 시작하고, 이메일과 전화번호 형식이 맞아야 합니다." }, { status: 400 });
  const current = (await loadHome()) ?? emptyHome();
  if (parsed.data.published !== current.published && !canPublishHome(role)) {
    return NextResponse.json({ error: "홍보 홈 공개와 내리기는 대표만 할 수 있습니다.", code: "FORBIDDEN" }, { status: 403 });
  }
  const home = canPublishHome(role) ? parsed.data : { ...parsed.data, published: current.published };
  const { error } = await supabaseAdmin.from("cw_site_settings").upsert({ id: 1, home, updated_by: auth.userId, updated_at: new Date().toISOString() });
  if (error) {
    console.error("[site-home] 저장 실패", error.code);
    return NextResponse.json({ error: "저장하지 못했습니다. 데이터베이스 업데이트가 필요합니다." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, home });
}
