import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { emptyHome, type HomeContent } from "../home/content";
import type { HomeProposal, ProposalSource } from "../home/proposal-rules";
import { reviewHomeProposal, type ProposalStore } from "../home/proposal-service";
import { registerHomeTools } from "../mcp/home-tools";
import type { SiteRole } from "../members/roles";
import {
  cancelHomeUpdate, failHomeUpdate, issueWorkerToken, pollWorker, proposeForRequest, readHomeUpdateCard,
  requestHomeUpdate, revokeWorkerToken, takeHomeUpdate, type WorkCardDeps, type WorkCardStore, type Worker, type WorkRequest,
} from "./work-card-service";

const K1 = "11111111-1111-4111-8111-111111111111";
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const changes = { headline: { value: "새 첫 문구", evidence: [K1] } };

let role: SiteRole | null;
let home: HomeContent;
let sources: ProposalSource[];
let proposals: HomeProposal[];
let requests: WorkRequest[];
let workers: (Worker & { tokenHash: string; revoked: boolean })[];
let now: number;

const proposalStore: ProposalStore = {
  roleOf: async () => role,
  loadHome: async () => clone(home),
  saveHome: async (next) => { home = clone(next); },
  listSources: async () => sources,
  findSources: async (ids) => sources.filter((s) => ids.includes(s.knowledgeId)),
  loadSections: async () => new Map(),
  saveSection: async () => undefined,
  insert: async (input) => {
    const row = { ...clone(input), id: randomUUID(), version: 1, createdAt: new Date(now).toISOString() };
    proposals.unshift(row);
    return clone(row);
  },
  list: async () => clone(proposals),
  get: async (id) => clone(proposals.find((p) => p.id === id) ?? null),
  update: async (id, version, items) => {
    const row = proposals.find((p) => p.id === id);
    if (!row || row.version !== version) return null;
    row.items = clone(items);
    row.version += 1;
    return clone(row);
  },
};

const isActive = (r: WorkRequest) => r.status === "queued" || r.status === "processing";
const cards: WorkCardStore = {
  insertRequest: async (requestedBy) => {
    if (requests.some(isActive)) return null;
    const row: WorkRequest = {
      id: randomUUID(), requestedBy, status: "queued", attempts: 0, claimedBy: null, claimedAt: null, leaseExpiresAt: null,
      proposalId: null, proposedAt: null, failureReason: null, version: 1, createdAt: new Date(now).toISOString(),
    };
    requests.unshift(row);
    return clone(row);
  },
  activeRequest: async () => clone(requests.find(isActive) ?? null),
  getRequest: async (id) => clone(requests.find((r) => r.id === id) ?? null),
  listRequests: async (limit) => clone(requests.slice(0, limit)),
  updateRequest: async (id, version, patch) => {
    const row = requests.find((r) => r.id === id);
    if (!row || row.version !== version) return null;
    Object.assign(row, patch, { version: version + 1 });
    return clone(row);
  },
  insertWorker: async ({ userId, tokenHash, tokenPrefix }) => {
    const row = { id: randomUUID(), userId, tokenHash, tokenPrefix, lastSeenAt: null, createdAt: new Date(now).toISOString(), revoked: false };
    workers.push(row);
    return clone(row);
  },
  listWorkers: async () => clone(workers.filter((w) => !w.revoked)),
  findWorker: async (hash) => clone(workers.find((w) => w.tokenHash === hash && !w.revoked) ?? null),
  touchWorker: async (id, at) => { workers.find((w) => w.id === id)!.lastSeenAt = at; },
  revokeWorker: async (id) => {
    const row = workers.find((w) => w.id === id && !w.revoked);
    if (row) row.revoked = true;
    return Boolean(row);
  },
};

const deps: WorkCardDeps = { cards, proposals: proposalStore, now: () => new Date(now) };
const later = (minutes: number) => { now += minutes * 60_000; };
const latest = async () => (await readHomeUpdateCard(deps, "u")).requests[0];

beforeEach(() => {
  role = "admin";
  home = { ...emptyHome(), published: true, headline: "원래 문구" };
  sources = [{ knowledgeId: K1, slug: "s1", title: "공개 글", excerpt: null, category: null, content: "본문", publishedAt: null, homeSection: null }];
  proposals = [];
  requests = [];
  workers = [];
  now = Date.parse("2026-12-28T00:00:00Z");
});

describe("홈 업데이트 업무카드", () => {
  it("구성원은 요청하거나 가져갈 수 없다", async () => {
    role = "staff";
    await expect(requestHomeUpdate(deps, "u")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(takeHomeUpdate(deps, "u")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(issueWorkerToken(deps, "u")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(readHomeUpdateCard(deps, "u")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("진행 중에는 다시 요청할 수 없다", async () => {
    await requestHomeUpdate(deps, "u");
    await expect(requestHomeUpdate(deps, "v")).rejects.toMatchObject({ code: "ALREADY_REQUESTED" });
    await takeHomeUpdate(deps, "u");
    await expect(requestHomeUpdate(deps, "u")).rejects.toMatchObject({ code: "ALREADY_REQUESTED" });
  });

  it("공개한 회사 지식이 없으면 요청하지 않는다", async () => {
    sources = [];
    await expect(requestHomeUpdate(deps, "u")).rejects.toMatchObject({ code: "NO_SOURCES" });
  });

  it("한 요청은 한 번만 가져간다", async () => {
    await requestHomeUpdate(deps, "u");
    expect(await takeHomeUpdate(deps, "u")).toMatchObject({ status: "processing", attempts: 1 });
    expect(await takeHomeUpdate(deps, "v")).toBeNull();
  });

  it("멈춘 요청은 다시 대기로 돌리고 세 번째에는 실패로 끝낸다", async () => {
    await requestHomeUpdate(deps, "u");
    for (let i = 0; i < 2; i++) {
      await takeHomeUpdate(deps, "u");
      later(31);
      expect((await latest()).state).toBe("queued");
    }
    await takeHomeUpdate(deps, "u");
    later(31);
    const done = await latest();
    expect(done.state).toBe("failed");
    expect(done.failureReason).toContain("3번");
  });

  it("시간이 지난 요청에는 수정안을 붙이지 않는다", async () => {
    const { id } = await requestHomeUpdate(deps, "u");
    await takeHomeUpdate(deps, "u");
    later(31);
    await expect(proposeForRequest(deps, "u", id, { changes })).rejects.toMatchObject({ code: "REQUEST_CLOSED" });
    expect(proposals).toHaveLength(0);
  });

  it("수정안 도착, 반영, 보류를 보여 준다", async () => {
    const { id } = await requestHomeUpdate(deps, "u");
    await takeHomeUpdate(deps, "u");
    const proposal = await proposeForRequest(deps, "u", id, { changes });
    expect((await latest()).state).toBe("proposed");
    expect(home.headline).toBe("원래 문구");
    await reviewHomeProposal(proposalStore, "u", proposal.id, { action: "apply", confirmed: true });
    const applied = await latest();
    expect(applied.state).toBe("applied");
    expect(applied.reviewedAt).toBeTruthy();
    await reviewHomeProposal(proposalStore, "u", proposal.id, { action: "undo", confirmed: true });
    await reviewHomeProposal(proposalStore, "u", proposal.id, { action: "hold" });
    expect((await latest()).state).toBe("held");
  });

  it("실패 이유를 남기고 취소할 수 있다", async () => {
    const first = await requestHomeUpdate(deps, "u");
    await takeHomeUpdate(deps, "u");
    await failHomeUpdate(deps, "u", first.id, "바꿀 내용이 없습니다.");
    expect(await latest()).toMatchObject({ state: "failed", failureReason: "바꿀 내용이 없습니다." });
    const second = await requestHomeUpdate(deps, "u");
    await cancelHomeUpdate(deps, "u", second.id);
    expect((await latest()).state).toBe("cancelled");
  });

  it("PC가 꺼져 있으면 기다리는 이유를 알려 준다", async () => {
    await requestHomeUpdate(deps, "u");
    expect((await readHomeUpdateCard(deps, "u")).waitingReason).toContain("연결하지 않았습니다");
    const { token } = await issueWorkerToken(deps, "u");
    expect(await pollWorker(deps, token)).toMatchObject({ pending: true });
    expect(await readHomeUpdateCard(deps, "u")).toMatchObject({ online: true, waitingReason: "내 PC가 곧 가져갑니다." });
    later(20);
    expect(await readHomeUpdateCard(deps, "u")).toMatchObject({ online: false });
    expect((await readHomeUpdateCard(deps, "u")).waitingReason).toContain("꺼져");
  });

  it("끊긴 키나 권한을 잃은 사람의 키는 받지 않는다", async () => {
    const { token, worker } = await issueWorkerToken(deps, "u");
    expect(workers[0].tokenHash).not.toBe(token);
    expect(JSON.stringify(await readHomeUpdateCard(deps, "u"))).not.toContain(token);
    role = "staff";
    await expect(pollWorker(deps, token)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    role = "admin";
    await revokeWorkerToken(deps, "u", worker.id);
    await expect(pollWorker(deps, token)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });
});

describe("업무카드 MCP 도구", () => {
  async function connect(scopes = ["mcp:read", "mcp:learn"]) {
    const server = new McpServer({ name: "t", version: "1" });
    registerHomeTools(server, { userId: "u", scopes }, proposalStore, cards);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "c", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    return client;
  }
  const call = async (client: Client, name: string, args: Record<string, unknown>) =>
    JSON.parse(((await client.callTool({ name, arguments: args })).content as { text: string }[])[0].text);

  it("반영 도구는 없다", async () => {
    const { tools } = await (await connect()).listTools();
    expect(tools.map((t) => t.name)).toEqual(["home_context", "home_propose", "home_request_take", "home_request_fail"]);
  });

  it("권한과 승인이 있어야 가져간다", async () => {
    await requestHomeUpdate(deps, "u");
    expect((await call(await connect(["mcp:read"]), "home_request_take", { approved: true })).code).toBe("FORBIDDEN");
    expect((await call(await connect(), "home_request_take", { approved: false })).code).toBe("NEEDS_APPROVAL");
    expect(requests[0].status).toBe("queued");
  });

  it("요청이 없으면 null 을 돌려준다", async () => {
    expect((await call(await connect(), "home_request_take", { approved: true })).request).toBeNull();
  });

  it("가져온 요청에 수정안을 연결한다", async () => {
    const client = await connect();
    const { id } = await requestHomeUpdate(deps, "u");
    const taken = await call(client, "home_request_take", { approved: true });
    expect(taken.request.requestId).toBe(id);
    expect(await call(client, "home_propose", { approved: true, requestId: id, changes })).toMatchObject({ requestId: id, applied: false });
    expect(requests[0].status).toBe("proposed");
  });

  it("requestId 를 빠뜨려도 가져간 요청에 연결한다", async () => {
    const client = await connect();
    await requestHomeUpdate(deps, "u");
    await call(client, "home_request_take", { approved: true });
    await call(client, "home_propose", { approved: true, changes });
    expect(requests[0].status).toBe("proposed");
  });

  it("실패를 알린다", async () => {
    const client = await connect();
    const { id } = await requestHomeUpdate(deps, "u");
    await call(client, "home_request_take", { approved: true });
    expect(await call(client, "home_request_fail", { approved: true, requestId: id, reason: "자료 부족" })).toMatchObject({ status: "failed" });
  });
});
