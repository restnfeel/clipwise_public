#!/usr/bin/env node
// 마이홈 업무카드 대기열 확인 스크립트. 요청이 있을 때만 OpenBot 에이전트를 깨운다.
// 사용법: node work-card-check.mjs setup <사이트 주소> | test
import { chmodSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
const dir = dirname(self);
const configPath = join(dir, "work-card-check.config.json");
const statePath = join(dir, "work-card-check.state.json");
const windows = process.platform === "win32";
const MAX_WAKES = 3;

class CheckError extends Error {}

function siteOrigin(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new CheckError("사이트 주소를 확인해 주세요."); }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new CheckError("https 주소만 쓸 수 있습니다.");
  return url.origin;
}

function writePrivate(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  if (!windows) chmodSync(path, 0o600);
}

function readConfig() {
  if (!existsSync(configPath)) throw new CheckError("설정 파일이 없습니다. 먼저 setup 을 실행해 주세요.");
  if (!windows && (statSync(configPath).mode & 0o077) !== 0) throw new CheckError("설정 파일 권한을 600 으로 바꿔 주세요.");
  let config;
  try { config = JSON.parse(readFileSync(configPath, "utf8")); } catch { throw new CheckError("설정 파일을 읽지 못했습니다."); }
  if (typeof config?.token !== "string" || !config.token.startsWith("cw_card_")) throw new CheckError("연결 키가 올바르지 않습니다.");
  return { site: siteOrigin(config.site), token: config.token };
}

async function poll({ site, token }) {
  let response;
  try {
    response = await fetch(`${site}/api/work-cards/poll`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new CheckError("사이트에 연결하지 못했습니다.");
  }
  if (response.status === 401) throw new CheckError("연결 키가 맞지 않거나 끊겼습니다.");
  if (!response.ok) throw new CheckError(`사이트가 오류로 답했습니다 (${response.status}).`);
  const body = await response.json().catch(() => null);
  if (typeof body?.pending !== "boolean") throw new CheckError("사이트 응답을 읽지 못했습니다.");
  return body;
}

/** 같은 요청으로 에이전트를 끝없이 깨우지 않는다. */
function allowWake(ticket) {
  let state = {};
  try { state = JSON.parse(readFileSync(statePath, "utf8")); } catch { /* 처음 */ }
  const count = state.ticket === ticket ? Number(state.count) || 0 : 0;
  if (count >= MAX_WAKES) return false;
  writePrivate(statePath, { ticket, count: count + 1 });
  return true;
}

async function check() {
  let wake = false;
  try {
    const body = await poll(readConfig());
    wake = body.pending && allowWake(String(body.ticket ?? "pending"));
  } catch (error) {
    process.stderr.write(`${error instanceof CheckError ? error.message : "확인하지 못했습니다."}\n`);
  }
  process.stdout.write(`${JSON.stringify({ wakeAgent: wake })}\n`);
}

function readSecret() {
  const input = process.stdin;
  return new Promise((resolve) => {
    let value = "";
    const tty = Boolean(input.isTTY);
    if (tty) {
      process.stderr.write("연결 키를 붙여넣고 Enter 를 눌러 주세요 (화면에 보이지 않습니다): ");
      input.setRawMode(true);
    }
    input.setEncoding("utf8");
    const done = () => {
      if (tty) { input.setRawMode(false); process.stderr.write("\n"); }
      input.pause();
      resolve(value.trim());
    };
    input.on("data", (chunk) => {
      for (const ch of chunk) {
        if (ch === "\u0003") { if (tty) input.setRawMode(false); process.exit(130); }
        if (ch === "\r" || ch === "\n") return done();
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    });
    input.on("end", done);
  });
}

function writeLauncher() {
  if (windows) {
    const path = join(dir, "work-card-check.cmd");
    writeFileSync(path, [
      "@echo off",
      `"${process.execPath}" "${self}" 2>nul`,
      'if errorlevel 1 echo {"wakeAgent":false}',
      "exit /b 0",
      "",
    ].join("\r\n"));
    return "work-card-check.cmd";
  }
  const quote = (s) => `'${s.replaceAll("'", "'\\''")}'`;
  const path = join(dir, "work-card-check.sh");
  writeFileSync(path, [
    "#!/bin/sh",
    `out=$(${quote(process.execPath)} ${quote(self)} 2>/dev/null)`,
    `if [ "$out" = '{"wakeAgent":true}' ]; then echo "$out"; else echo '{"wakeAgent":false}'; fi`,
    "exit 0",
    "",
  ].join("\n"), { mode: 0o700 });
  chmodSync(path, 0o700);
  return "work-card-check.sh";
}

async function setup(raw) {
  const site = siteOrigin(raw ?? "");
  const token = await readSecret();
  if (!/^cw_card_[A-Za-z0-9_-]+$/.test(token)) throw new CheckError("연결 키 형식이 아닙니다.");
  await poll({ site, token });
  writePrivate(configPath, { site, token });
  const launcher = writeLauncher();
  console.log(`연결했습니다. 루틴의 checkScript 는 ${launcher} 입니다.`);
}

async function test() {
  const body = await poll(readConfig());
  console.log(body.pending ? "연결됨. 기다리는 요청이 있습니다." : "연결됨. 기다리는 요청이 없습니다.");
}

const [command, arg] = process.argv.slice(2);
if (!command) {
  await check();
} else {
  try {
    if (command === "setup") await setup(arg);
    else if (command === "test") await test();
    else throw new CheckError("사용법: setup <사이트 주소> 또는 test");
  } catch (error) {
    console.error(error instanceof CheckError ? error.message : "처리하지 못했습니다.");
    process.exitCode = 1;
  }
}
