import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { isSiteOwner } from "@/lib/branding/site-settings";
import { supabaseAdmin } from "@/lib/supabase";

const schema = z.object({
  brandName: z.string().trim().max(40),
  // 빈 값(null)이면 로고 없이 이름만 보여 준다. SVG 는 받지 않는다.
  logoDataUrl: z.string().max(300000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).nullable().optional(),
});

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const { data } = await supabaseAdmin.from("cw_site_settings").select("brand_name,logo_data_url").eq("id", 1).maybeSingle();
  return NextResponse.json({ canEdit: await isSiteOwner(auth.userId), brandName: data?.brand_name ?? "", logoDataUrl: data?.logo_data_url ?? null });
}

export async function PUT(request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  if (!(await isSiteOwner(auth.userId))) return NextResponse.json({ error: "사이트 주인만 바꿀 수 있습니다." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "이름은 40자까지, 로고는 PNG·JPG·WEBP 그림만 됩니다." }, { status: 400 });
  const { brandName, logoDataUrl } = parsed.data;
  const { error } = await supabaseAdmin.from("cw_site_settings").upsert({
    id: 1,
    brand_name: brandName || null,
    ...(logoDataUrl === undefined ? {} : { logo_data_url: logoDataUrl }),
    updated_by: auth.userId,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[site-settings] 저장 실패", error.code);
    return NextResponse.json({ error: "저장하지 못했습니다. 데이터베이스 설정 테이블을 확인해 주세요." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
