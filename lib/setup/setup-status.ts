import { checkEnv, googleCallbackUrl, hasEnvErrors, senderAddress, siteOrigin, type EnvCheckItem } from "./env-check.mjs";

export type SetupStatus = {
  items: EnvCheckItem[];
  ready: boolean;
  siteUrl: string | null;
  googleCallbackUrl: string | null;
  mailFrom: string | null;
  mailConfigured: boolean;
};

/** NEXT_PUBLIC_ 값은 빌드 때 직접 읽어야 들어간다. */
export function readSetupEnv(): Record<string, string | undefined> {
  return {
    NEXTAUTH_URL: process.env.NEXTAUTH_URL,
    NEXTAUTH_SECRET: process.env.NEXTAUTH_SECRET,
    MCP_PUBLIC_BASE_URL: process.env.MCP_PUBLIC_BASE_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
  };
}

export function buildSetupStatus(env: Record<string, string | undefined> = readSetupEnv()): SetupStatus {
  const items = checkEnv(env);
  const mailFrom = senderAddress(env.RESEND_FROM_EMAIL);
  return {
    items,
    ready: !hasEnvErrors(items),
    siteUrl: siteOrigin(env),
    googleCallbackUrl: googleCallbackUrl(env),
    mailFrom,
    mailConfigured: Boolean(env.RESEND_API_KEY?.trim() && mailFrom),
  };
}

export function databaseEnvBroken(env: Record<string, string | undefined> = readSetupEnv()) {
  return checkEnv(env).some((item) => item.group === "database" && item.level === "error");
}
