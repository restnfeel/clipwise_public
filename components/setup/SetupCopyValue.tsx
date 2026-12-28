"use client";

import { copyWithNotice } from "@/lib/notice";

export function SetupCopyValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="mt-3 border border-[var(--cw-border)] bg-[var(--cw-paper)] p-3 text-sm">
      <p className="text-xs font-semibold text-[var(--cw-muted)]">{label}</p>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
        <code className="select-all break-all text-xs text-[var(--cw-ink)]">{value}</code>
        <button type="button" onClick={() => void copyWithNotice(value)} aria-label={`${label} 복사`} className="border border-[var(--cw-border)] px-3 py-1.5 text-xs font-semibold">복사</button>
      </div>
    </div>
  );
}
