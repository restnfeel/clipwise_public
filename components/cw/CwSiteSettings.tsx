"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { notice } from "@/lib/notice";
import { useCwBranding } from "@/components/cw/CwBrandingProvider";

/** 고른 그림을 256px 안쪽의 PNG 로 줄인다. */
async function toLogoDataUrl(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 256 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

export function CwSiteSettings() {
  const branding = useCwBranding();
  const router = useRouter();
  const [canEdit, setCanEdit] = useState<boolean | null>(null);
  const [name, setName] = useState("");
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/site-settings", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const body = await response.json();
        setCanEdit(body.canEdit);
        setName(body.brandName);
        setSaved(body.logoDataUrl);
      })
      .catch(() => notice.error("설정을 읽지 못했습니다."));
  }, []);

  const preview = logo === undefined ? saved : logo;

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const response = await fetch("/api/site-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ brandName: name, logoDataUrl: logo }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      setSaved(preview);
      setLogo(undefined);
      notice.success("저장했습니다.");
      router.refresh();
    } catch (error) {
      notice.error(error instanceof Error && error.message ? error.message : "저장하지 못했습니다.");
    } finally {
      setSaving(false);
    }
  };

  if (canEdit === null) return <p className="mt-8 text-sm text-[var(--cw-muted)]">불러오는 중입니다.</p>;
  if (!canEdit) return <p className="mt-8 text-sm text-[var(--cw-muted)]">사이트 이름과 로고는 대표만 바꿀 수 있습니다.</p>;

  return (
    <form onSubmit={save} className="mt-8 max-w-xl space-y-6 border border-[var(--cw-border)] bg-[var(--cw-panel)] p-5 md:p-8">
      <label className="block text-sm font-semibold">
        사이트 이름
        <input suppressHydrationWarning value={name} onChange={(event) => setName(event.target.value)} maxLength={40} placeholder={branding.brandName} className="mt-2 w-full border border-[var(--cw-border)] bg-[var(--cw-paper)] px-3 py-3 text-base font-normal text-[var(--cw-ink)]" />
        <span className="mt-2 block text-xs font-normal text-[var(--cw-muted)]">비워 두면 기본 이름을 씁니다.</span>
      </label>
      <div className="text-sm font-semibold">
        로고
        <div className="mt-2 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {preview ? <img src={preview} alt="로고 미리보기" className="h-16 w-16 rounded-full border border-[var(--cw-border)] object-cover" /> : <span className="text-sm font-normal text-[var(--cw-ink)]">{name.trim() || branding.brandName}</span>}
          <label className="cursor-pointer border border-[var(--cw-border)] px-4 py-3">
            그림 고르기
            <input suppressHydrationWarning type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void toLogoDataUrl(file).then(setLogo).catch(() => notice.error("그림을 읽지 못했습니다."));
            }} />
          </label>
          {preview ? <button type="button" onClick={() => setLogo(null)} className="font-normal text-[var(--cw-muted)]">로고 빼기</button> : null}
        </div>
        <span className="mt-2 block text-xs font-normal text-[var(--cw-muted)]">로고가 없으면 이름만 글자로 보여 줍니다. 정사각형 그림이 가장 잘 맞습니다.</span>
      </div>
      <button type="submit" disabled={saving} className="w-full bg-[var(--cw-accent)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving ? "저장하는 중" : "저장"}</button>
    </form>
  );
}
