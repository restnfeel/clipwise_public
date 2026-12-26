import Link from "next/link";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { readSiteLegal } from "@/lib/legal/site-legal";

export default async function TermsPage() {
  const legal = readSiteLegal({ ...process.env, NEXT_PUBLIC_BRAND_NAME: (await getSiteBrand()).brandName });
  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-[var(--cw-paper)] px-6 py-16 text-[var(--cw-ink)]">
      <p className="text-sm">
        <Link href="/" className="text-[var(--cw-accent)]">홈으로</Link>
      </p>
      <h1 className="mt-6 font-serif text-4xl">이용약관</h1>
      <p className="mt-4 text-sm text-[var(--cw-muted)]">{legal.effectiveDateLine}</p>
      <div className="mt-10 space-y-8 text-sm leading-8 text-[var(--cw-body)]">
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">1. 운영자</h2>
          <p>{`운영자: ${legal.displayName}. ${legal.contactLine}`}</p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">2. 서비스</h2>
          <p>
            {`${legal.brandName}에서는 로그인한 사람이 자기 지식 공간에서 원본을 모으고, 지식 카드로 정리하고, 공개로 표시한 글을 보여 줄 수 있습니다. AI 에이전트 연결은 로그인한 사람이 키를 발급한 경우에만 됩니다.`}
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">3. 로그인</h2>
          <p>
            {`Google 계정으로 로그인합니다.${legal.kakaoEnabled ? " 운영자가 카카오 로그인을 켜 두었으면 카카오 계정으로도 로그인할 수 있습니다." : ""} 허용 이메일을 정해 둔 경우, 그 목록에 있는 계정만 들어올 수 있습니다.`}
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">4. 이용자가 올릴 내용</h2>
          <p>이용자는 자신이 올린 글과 연결한 원본에 책임이 있습니다. 다른 사람의 정보를 도용하거나, 다른 사람의 권리를 침해하는 내용을 올려서는 안 됩니다.</p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">5. 요금</h2>
          <p>이 기본 사이트에는 결제 기능이 없습니다. 운영자가 연결한 외부 서비스 비용은 그 서비스를 쓰는 쪽이 부담합니다.</p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">6. 탈퇴</h2>
          <p>
            로그인한 사람은 내 정보 화면에서 탈퇴할 수 있습니다. 탈퇴 후에는 다시 로그인할 수 없습니다.
            이름과 이메일은 탈퇴 기록에 남고, 지식 공간의 내용은 탈퇴만으로 지워지지 않습니다.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">7. 개인정보</h2>
          <p>
            개인정보 처리에 관한 안내는 <Link href="/privacy" className="text-[var(--cw-accent)]">개인정보 처리방침</Link>에 있습니다.
          </p>
        </section>
        {legal.missingConfirmations.length > 0 ? (
          <section>
            <h2 className="font-semibold text-[var(--cw-ink)]">운영자가 확인할 내용</h2>
            <p>사이트를 다른 사람에게 공개하기 전에 아래 항목을 정해 설정에 넣어 주세요.</p>
            <ul className="mt-3 list-disc pl-6">
              {legal.missingConfirmations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </main>
  );
}
