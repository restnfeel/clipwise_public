import type { EnvCheckItem, EnvCheckLevel } from "@/lib/setup/env-check.mjs";

const LABEL: Record<EnvCheckLevel, { text: string; tone: string }> = {
  ok: { text: "정상", tone: "text-emerald-700" },
  error: { text: "고칠 것", tone: "text-red-600" },
  warn: { text: "확인", tone: "text-amber-700" },
  optional: { text: "선택", tone: "text-[var(--cw-muted)]" },
};

export function SetupChecks({ items }: { items: EnvCheckItem[] }) {
  return (
    <ul className="mt-3 space-y-2 text-sm leading-6">
      {items.map((item) => (
        <li key={item.name} className="border-l-2 border-[var(--cw-border)] pl-3">
          <span className={`mr-2 text-xs font-bold ${LABEL[item.level].tone}`}>{LABEL[item.level].text}</span>
          <code className="break-all text-xs font-semibold text-[var(--cw-ink)]">{item.name}</code>
          <p className="text-[var(--cw-body)]">{item.message}</p>
        </li>
      ))}
    </ul>
  );
}
