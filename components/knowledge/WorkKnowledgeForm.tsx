"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { notice } from "@/lib/notice";
import { WORK_KNOWLEDGE_TYPE_LABEL, WORK_KNOWLEDGE_TYPES, type WorkKnowledgeType } from "@/lib/knowledge/work-knowledge";

export function WorkKnowledgeForm({ onSaved }: { onSaved: () => void }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [type, setType] = useState<WorkKnowledgeType>("document");
  const [saving, setSaving] = useState(false);
  const [secretOpen, setSecretOpen] = useState(false);

  const save = async (acknowledgeSecret = false) => {
    setSaving(true);
    try {
      const response = await fetch("/api/knowledge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, type, acknowledgeSecret }),
      });
      const payload = await response.json().catch(() => ({})) as { error?: string; code?: string };
      if (response.status === 409 && payload.code === "SECRET_WARNING") {
        setSecretOpen(true);
        return;
      }
      if (!response.ok) throw new Error(payload.error || "업무 지식을 저장하지 못했습니다.");
      setTitle("");
      setBody("");
      notice.success("내 업무 지식에 저장했습니다.");
      onSaved();
    } catch (error) {
      notice.error(error instanceof Error ? error.message : "업무 지식을 저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border border-[var(--cw-border)] bg-[var(--cw-panel)] p-6">
      <h3 className="font-serif text-2xl">새 업무 지식</h3>
      <p className="mt-2 text-sm leading-7 text-[var(--cw-body)]">회의, 결정, 할 일, 노하우처럼 회사 일에 필요한 내용만 남깁니다. 저장한 내용은 대표와 관리자가 볼 수 있습니다.</p>
      <div className="mt-4 grid gap-3">
        <input suppressHydrationWarning value={title} onChange={(event) => setTitle(event.target.value)} placeholder="제목" className="min-h-11 border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 text-sm" />
        <select suppressHydrationWarning value={type} onChange={(event) => setType(event.target.value as WorkKnowledgeType)} aria-label="종류" className="min-h-11 border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 text-sm">
          {WORK_KNOWLEDGE_TYPES.map((value) => <option key={value} value={value}>{WORK_KNOWLEDGE_TYPE_LABEL[value]}</option>)}
        </select>
        <textarea suppressHydrationWarning value={body} onChange={(event) => setBody(event.target.value)} placeholder="내용" rows={4} className="border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 py-2 text-sm" />
        <button type="button" onClick={() => void save()} disabled={saving || !title.trim() || !body.trim()} className="inline-flex min-h-11 items-center justify-center gap-2 border border-[var(--cw-accent)] bg-[var(--cw-accent)] px-4 text-sm font-semibold text-white disabled:opacity-50">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {saving ? "저장 중…" : "내 업무 지식에 저장"}
        </button>
      </div>
      <ConfirmDialog isOpen={secretOpen} title="저장 전 확인" message="비밀번호나 키로 보이는 내용이 있습니다. 회사 업무 지식만 저장하세요." confirmText="그래도 저장" cancelText="고치기" type="warning" onConfirm={() => { setSecretOpen(false); void save(true); }} onCancel={() => setSecretOpen(false)} />
    </section>
  );
}
