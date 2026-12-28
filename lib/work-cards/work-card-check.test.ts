import { execFile } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TOKEN = "cw_card_testtoken";
let dir: string;
let server: Server;
let site: string;
let reply: { status: number; body: unknown };

function run(args: string[], input = "", command = process.execPath) {
  return new Promise<{ code: number; out: string; err: string }>((resolve) => {
    const child = execFile(command, args, (error, out, err) => resolve({ code: error ? 1 : 0, out, err }));
    child.stdin?.end(input);
  });
}
const script = (args: string[] = [], input = "") => run([join(dir, "work-card-check.mjs"), ...args], input);

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "work-card-"));
  copyFileSync("public/work-card-check.mjs", join(dir, "work-card-check.mjs"));
  reply = { status: 200, body: { pending: false, ticket: null } };
  server = createServer((req, res) => {
    const ok = req.headers.authorization === `Bearer ${TOKEN}`;
    res.writeHead(ok ? reply.status : 401, { "content-type": "application/json" });
    res.end(JSON.stringify(reply.body));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  site = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

describe("PC 확인 스크립트", () => {
  it("키를 600 권한 파일에 두고 출력하지 않는다", async () => {
    const result = await script(["setup", site], `${TOKEN}\n`);
    expect(result.code).toBe(0);
    expect(result.out + result.err).not.toContain(TOKEN);
    if (process.platform !== "win32") expect(statSync(join(dir, "work-card-check.config.json")).mode & 0o777).toBe(0o600);
  });

  it("요청이 있을 때만 깨운다", async () => {
    await script(["setup", site], `${TOKEN}\n`);
    expect((await script()).out.trim()).toBe('{"wakeAgent":false}');
    reply.body = { pending: true, ticket: "a:0" };
    expect((await script()).out.trim()).toBe('{"wakeAgent":true}');
  });

  it("같은 요청으로는 세 번까지만 깨운다", async () => {
    await script(["setup", site], `${TOKEN}\n`);
    reply.body = { pending: true, ticket: "a:0" };
    for (let i = 0; i < 3; i++) await script();
    expect((await script()).out.trim()).toBe('{"wakeAgent":false}');
    reply.body = { pending: true, ticket: "a:1" };
    expect((await script()).out.trim()).toBe('{"wakeAgent":true}');
  });

  it("설정이 없거나 오류가 나도 깨우지 않는다", async () => {
    expect(await script()).toMatchObject({ code: 0, out: '{"wakeAgent":false}\n' });
    await script(["setup", site], `${TOKEN}\n`);
    reply.status = 500;
    expect(await script()).toMatchObject({ code: 0, out: '{"wakeAgent":false}\n' });
  });

  it("실행 파일은 스크립트가 없어도 깨우지 않는다", async () => {
    if (process.platform === "win32") return;
    await script(["setup", site], `${TOKEN}\n`);
    reply.body = { pending: true, ticket: "a:0" };
    expect((await run([], "", join(dir, "work-card-check.sh"))).out.trim()).toBe('{"wakeAgent":true}');
    rmSync(join(dir, "work-card-check.mjs"));
    expect(await run([], "", join(dir, "work-card-check.sh"))).toMatchObject({ code: 0, out: '{"wakeAgent":false}\n' });
  });

  it("암호화되지 않은 외부 주소는 받지 않는다", async () => {
    expect((await script(["setup", "http://example.com"], `${TOKEN}\n`)).code).toBe(1);
  });
});
