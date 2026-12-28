import { z } from "zod";
import { checkMailDomain, sendTestMail } from "../mail/mail-setup";
import { canManageMembers, type SiteRole } from "../members/roles";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("check_mail_domain") }),
  z.object({ action: z.literal("send_test_mail"), confirmed: z.literal(true) }),
]);

type Member = { email: string; status: string; siteRole: SiteRole } | null;
type Deps = {
  brandName: () => Promise<string>;
  check?: typeof checkMailDomain;
  send?: typeof sendTestMail;
};

export async function runSetupAction(member: Member, body: unknown, { brandName, check = checkMailDomain, send = sendTestMail }: Deps) {
  if (!member || member.status !== "active" || !canManageMembers(member.siteRole)) {
    return { status: 403, body: { error: "대표와 관리자만 확인할 수 있습니다.", code: "FORBIDDEN" } };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { status: 400, body: { error: "요청을 확인해 주세요.", code: "INVALID_INPUT" } };
  if (parsed.data.action === "check_mail_domain") return { status: 200, body: await check() };
  // 시험 메일은 로그인한 본인에게만 보낸다.
  const result = await send(member.email, await brandName());
  if (!result.ok) return { status: result.status, body: { error: result.error, code: result.code } };
  return { status: 200, body: { ok: true } };
}
