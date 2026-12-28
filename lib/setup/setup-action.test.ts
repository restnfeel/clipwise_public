import { describe, expect, it, vi } from "vitest";
import { runSetupAction } from "./setup-action";

const owner = { email: "me@example.com", status: "active", siteRole: "representative" as const };
const deps = () => ({ brandName: async () => "홈", send: vi.fn(async () => ({ ok: true as const })), check: vi.fn() });

describe("연결 상태 요청", () => {
  it("구성원은 시험 메일을 보낼 수 없다", async () => {
    const d = deps();
    expect((await runSetupAction({ ...owner, siteRole: "staff" }, { action: "send_test_mail", confirmed: true }, d)).status).toBe(403);
    expect(d.send).not.toHaveBeenCalled();
  });

  it("중지된 관리자는 확인할 수 없다", async () => {
    expect((await runSetupAction({ ...owner, status: "suspended" }, { action: "check_mail_domain" }, deps())).status).toBe(403);
  });

  it("확인 없이는 시험 메일을 보내지 않는다", async () => {
    const d = deps();
    expect((await runSetupAction(owner, { action: "send_test_mail" }, d)).status).toBe(400);
    expect(d.send).not.toHaveBeenCalled();
  });

  it("다른 주소를 넣어도 로그인한 본인에게만 보낸다", async () => {
    const d = deps();
    await runSetupAction(owner, { action: "send_test_mail", confirmed: true, to: "other@example.com" }, d);
    expect(d.send).toHaveBeenCalledWith("me@example.com", "홈");
  });
});
