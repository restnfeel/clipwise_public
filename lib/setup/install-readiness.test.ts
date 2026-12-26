import { describe, expect, it } from "vitest";
import { readInstallReadiness } from "./install-readiness";

describe("설치 준비 상태", () => {
  it("키가 없어도 앱이 멈추지 않고 준비 안 됨만 표시한다", () => {
    expect(readInstallReadiness({})).toEqual({ googleReady: false, resendReady: false });
  });

  it("키 이름만 확인하고 값은 결과에 넣지 않는다", () => {
    const result = readInstallReadiness({
      GOOGLE_CLIENT_ID: "id",
      GOOGLE_CLIENT_SECRET: "secret",
      RESEND_API_KEY: "re_test",
      RESEND_FROM_EMAIL: "noreply@example.com",
    });
    expect(result).toEqual({ googleReady: true, resendReady: true });
    expect(JSON.stringify(result)).not.toMatch(/secret|re_test/);
  });
});
