export type EnvCheckGroup = "site" | "database" | "secret" | "google" | "mail";
export type EnvCheckLevel = "ok" | "error" | "warn" | "optional";
export type EnvCheckItem = { name: string; group: EnvCheckGroup; level: EnvCheckLevel; message: string };
type Env = Record<string, string | undefined>;

export function parseHttpUrl(raw: string): URL | null;
export function isLocalHost(hostname: string): boolean;
export function siteOrigin(env: Env): string | null;
export function googleCallbackUrl(env: Env): string | null;
export function senderAddress(raw: string | undefined): string | null;
export function senderDomain(raw: string | undefined): string | null;
export function checkEnv(env: Env): EnvCheckItem[];
export function hasEnvErrors(items: EnvCheckItem[]): boolean;
