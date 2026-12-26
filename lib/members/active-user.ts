import { supabaseAdmin } from "@/lib/supabase";
import { isSiteRole, type SiteRole } from "./roles";

export type ActiveMember = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  siteRole: SiteRole;
};

export async function loadMember(userId: string): Promise<ActiveMember | null> {
  const { data } = await supabaseAdmin.from("users").select("id,email,name,status,site_role").eq("id", userId).maybeSingle();
  if (!data || !isSiteRole(data.site_role)) return null;
  return { id: data.id, email: data.email, name: data.name, status: data.status, siteRole: data.site_role };
}

export async function userIsActive(userId: string): Promise<boolean> {
  const member = await loadMember(userId);
  return member?.status === "active";
}
