import { senderAddress, senderDomain } from "../setup/env-check.mjs";

type Deps = { env?: Record<string, string | undefined>; fetchImpl?: typeof fetch };

export type MailDomainStatus = {
  state: "verified" | "pending" | "missing" | "unknown" | "invalid_key" | "not_configured";
  message: string;
};

function resendErrorMessage(status: number, body: { name?: string; message?: string }) {
  const message = body.message || "";
  if (body.name === "restricted_api_key" || body.name === "suspended_api_key") return "이 Resend API 키는 지금 쓸 수 없습니다. Resend의 API Keys에서 확인하세요.";
  if (status === 401 || /api key is invalid/i.test(message)) return "Resend API 키가 올바르지 않습니다. RESEND_API_KEY 를 다시 확인하세요.";
  if (/only send testing emails/i.test(message)) return "시험용 보내는 주소는 Resend 가입자 본인에게만 보낼 수 있습니다. 내 도메인을 인증하고 RESEND_FROM_EMAIL 을 바꾸세요.";
  if (/not verified/i.test(message)) return "보내는 주소의 도메인이 아직 인증되지 않았습니다. Resend의 Domains에서 인증 상태를 확인하세요.";
  if (status === 429) return "Resend 발송 한도에 걸렸습니다. 잠시 뒤 다시 시도하세요.";
  return "Resend가 요청을 받지 않았습니다. 키와 보내는 주소를 확인하세요.";
}

async function readBody(response: Response) {
  try {
    return (await response.json()) as { name?: string; message?: string; data?: Array<{ name?: string; status?: string }>; has_more?: boolean };
  } catch {
    return {};
  }
}

/** 메일을 보내지 않고 발신 도메인 인증 상태만 읽는다. */
export async function checkMailDomain({ env = process.env, fetchImpl = fetch }: Deps = {}): Promise<MailDomainStatus> {
  const key = env.RESEND_API_KEY?.trim();
  const domain = senderDomain(env.RESEND_FROM_EMAIL);
  if (!key || !domain) return { state: "not_configured", message: "RESEND_API_KEY 와 RESEND_FROM_EMAIL 을 먼저 적어 주세요." };
  if (domain === "resend.dev") return { state: "pending", message: "시험용 주소라 Resend 가입자 본인에게만 보낼 수 있습니다." };
  try {
    const response = await fetchImpl("https://api.resend.com/domains?limit=100", {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    const body = await readBody(response);
    if (!response.ok) {
      if (body.name === "restricted_api_key" && response.status === 401) {
        return { state: "unknown", message: "발송 전용 키라 도메인 상태를 읽을 수 없습니다. Resend의 Domains에서 보거나 시험 메일을 보내 보세요." };
      }
      if (response.status === 400 || response.status === 401 || response.status === 403) return { state: "invalid_key", message: resendErrorMessage(response.status, body) };
      return { state: "unknown", message: resendErrorMessage(response.status, body) };
    }
    const found = (body.data || []).find((item) => item.name?.toLowerCase() === domain);
    if (!found) {
      if (body.has_more) return { state: "unknown", message: "도메인 목록이 길어 확인하지 못했습니다. Resend의 Domains에서 확인하세요." };
      return { state: "missing", message: `Resend에 ${domain} 도메인이 없습니다. Domains에서 이 도메인을 추가하세요.` };
    }
    if (found.status === "verified") return { state: "verified", message: `${domain} 도메인 인증이 끝났습니다.` };
    return { state: "pending", message: `${domain} 도메인 인증이 아직 끝나지 않았습니다. Resend가 알려 준 DNS 기록을 넣었는지 확인하세요.` };
  } catch {
    return { state: "unknown", message: "Resend에 연결하지 못했습니다. 잠시 뒤 다시 확인하세요." };
  }
}

export async function sendTestMail(to: string, siteName: string, { env = process.env, fetchImpl = fetch }: Deps = {}) {
  const key = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM_EMAIL?.trim();
  if (!key || !from || !senderAddress(from)) {
    return { ok: false as const, status: 400, code: "MAIL_NOT_CONFIGURED", error: "RESEND_API_KEY 와 RESEND_FROM_EMAIL 을 먼저 적어 주세요." };
  }
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `[${siteName}] 시험 메일`,
        text: "메일 설정이 연결됐습니다. 이 메일이 보이면 초대 메일도 같은 주소로 보낼 수 있습니다.",
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (response.ok) return { ok: true as const };
    return { ok: false as const, status: 502, code: "MAIL_SEND_FAILED", error: resendErrorMessage(response.status, await readBody(response)) };
  } catch {
    return { ok: false as const, status: 502, code: "MAIL_UNREACHABLE", error: "Resend에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요." };
  }
}
