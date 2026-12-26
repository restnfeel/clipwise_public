import { cache } from "react";
import { connection } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { readSiteBrand, type SiteBrand } from "./site-brand";

async function readRow() {
  try {
    const { data, error } = await supabaseAdmin.from("cw_site_settings").select("brand_name,logo_data_url").eq("id", 1).maybeSingle();
    return error ? null : data;
  } catch {
    return null;
  }
}

/** 설정 화면에 저장한 값이 먼저이고, 없으면 환경 변수와 기본값을 쓴다. */
export async function loadSiteBrand(): Promise<SiteBrand> {
  const row = await readRow();
  return readSiteBrand({
    ...process.env,
    ...(row?.brand_name ? { NEXT_PUBLIC_BRAND_NAME: row.brand_name } : {}),
    ...(row?.logo_data_url ? { NEXT_PUBLIC_BRAND_LOGO_URL: row.logo_data_url } : {}),
  });
}

export const getSiteBrand = cache(async () => {
  await connection();
  return loadSiteBrand();
});

/** 사이트 설정은 대표만 바꾼다. */
export async function isSiteOwner(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from("users").select("id,site_role,status").eq("id", userId).maybeSingle();
  return data?.status === "active" && data?.site_role === "representative";
}
