import type { readHomeUpdateCard } from "@/lib/work-cards/work-card-service";

export type WorkCardData = Awaited<ReturnType<typeof readHomeUpdateCard>>;

export const button = "border border-[var(--cw-border)] px-3 py-2 text-sm font-semibold disabled:opacity-50";
export const primary = "bg-[var(--cw-accent)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-50";
export const panel = "border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5";

export async function callApi<T>(path: string, method = "GET"): Promise<T> {
  const response = await fetch(path, { method, cache: "no-store" }).catch(() => null);
  const body = response ? await response.json().catch(() => ({})) : {};
  if (!response?.ok) throw new Error(body.error || "업무카드를 처리하지 못했습니다.");
  return body as T;
}

export const when = (at: string | null) => (at ? new Date(at).toLocaleString("ko-KR") : "아직");
