import Link from "next/link";
import { getSiteBrand } from "@/lib/branding/site-settings";
import { readSiteLegal } from "@/lib/legal/site-legal";

export default async function PrivacyPage() {
  const legal = readSiteLegal({ ...process.env, NEXT_PUBLIC_BRAND_NAME: (await getSiteBrand()).brandName });
  return (
    <main className="mx-auto min-h-screen max-w-3xl bg-[var(--cw-paper)] px-6 py-16 text-[var(--cw-ink)]">
      <p className="text-sm">
        <Link href="/" className="text-[var(--cw-accent)]">홈으로</Link>
      </p>
      <h1 className="mt-6 font-serif text-4xl">개인정보 처리방침</h1>
      <p className="mt-4 text-sm text-[var(--cw-muted)]">{legal.effectiveDateLine}</p>
      <div className="mt-10 space-y-8 text-sm leading-8 text-[var(--cw-body)]">
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">1. 운영자</h2>
          <p>{`운영자: ${legal.displayName}. 사이트 이름: ${legal.brandName}. ${legal.contactLine}`}</p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">2. 이 사이트가 다루는 정보</h2>
          <ul className="list-disc space-y-2 pl-6">
            {legal.privacyFacts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
            <li>에이전트가 지식을 읽거나 저장한 기록의 요약을 남깁니다.</li>
          </ul>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">3. 외부로 나가는 경우</h2>
          <ul className="list-disc space-y-2 pl-6">
            <li>Google 로그인을 쓰면 로그인에 필요한 정보가 Google과 오갑니다.</li>
            {legal.resendEnabled ? <li>구성원을 초대하면 초대 메일을 보내기 위해 이메일 주소가 메일 발송 서비스로 전달됩니다.</li> : null}
            <li>Tiro를 연결하고 동기화하면, 저장한 키로 Tiro에서 노트를 가져옵니다.</li>
            {legal.aiEnabled ? <li>AI 자동 정리를 실행하면 해당 지식의 제목, 요약, 본문 일부와 분류 이름이 설정된 AI 서비스로 전송됩니다.</li> : <li>AI 키가 없으면 지식 내용을 AI 서비스로 보내지 않습니다.</li>}
            {legal.analyticsEnabled ? <li>방문 통계를 켜 두었으면 Google Analytics가 방문 기록을 수집할 수 있습니다.</li> : null}
            <li>이용자가 MCP로 AI 에이전트를 연결하면, 그 에이전트가 허용된 범위의 지식을 읽을 수 있습니다.</li>
          </ul>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">4. 이용자가 할 수 있는 일</h2>
          <p>로그인한 사람은 내 정보에서 프로필을 확인하고 탈퇴할 수 있습니다. 원본 연결 화면에서 Tiro 키를 지우거나 바꿀 수 있습니다. 그 밖의 요청은 운영자 연락처가 있을 때 그곳으로 하면 됩니다.</p>
        </section>
        <section>
          <h2 className="font-semibold text-[var(--cw-ink)]">5. 운영자가 확인할 내용</h2>
          <p>아래 항목은 이 기본 사이트가 대신 정해 두지 않습니다. 운영자가 자신의 운영 방식에 맞게 확인해야 합니다.</p>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            {legal.missingConfirmations.map((item) => (
              <li key={item}>{item}</li>
            ))}
            <li>탈퇴 뒤에도 남는 탈퇴 기록과 지식 공간 내용을 얼마나 둘지</li>
            <li>데이터베이스와 서버를 어디에 두는지</li>
            <li>공개한 글에 다른 사람 정보가 들어 있지 않은지</li>
            {legal.resendEnabled ? <li>초대 메일 발송 서비스 사용 여부</li> : null}
            {legal.aiEnabled ? <li>AI 서비스에 지식 내용이 전달되는 것에 대한 안내</li> : null}
            {legal.analyticsEnabled ? <li>방문 통계 사용 여부</li> : null}
          </ul>
        </section>
      </div>
    </main>
  );
}
