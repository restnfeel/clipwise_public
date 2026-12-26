type EnvLike = Record<string, string | undefined>;

export type InviteMailResult =
  | { sent: true }
  | { sent: false; code: "RESEND_DISABLED" | "RESEND_ERROR" };

export function resendConfigured(env: EnvLike = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.RESEND_FROM_EMAIL?.trim());
}

export async function sendInviteMail(input: {
  to: string;
  inviteUrl: string;
  brandName: string;
  fetchImpl?: typeof fetch;
  env?: EnvLike;
}): Promise<InviteMailResult> {
  const env = input.env ?? process.env;
  const apiKey = env.RESEND_API_KEY?.trim();
  const from = env.RESEND_FROM_EMAIL?.trim();
  if (!apiKey || !from) return { sent: false, code: "RESEND_DISABLED" };

  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: `${input.brandName} 초대`,
        text: `${input.brandName}에 초대되었습니다. 아래 주소에서 Google 계정으로 로그인해 주세요.\n\n${input.inviteUrl}`,
      }),
    });
    if (!response.ok) return { sent: false, code: "RESEND_ERROR" };
    return { sent: true };
  } catch {
    return { sent: false, code: "RESEND_ERROR" };
  }
}
