import { beforeEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerHomeTools } from "../mcp/home-tools";
import type { SiteRole } from "../members/roles";
import { emptyHome, type HomeContent, type HomeSectionKey } from "./content";
import type { HomeProposal, ProposalSource } from "./proposal-rules";
import { createHomeProposal, listHomeProposals, readHomeContext, reviewHomeProposal, type ProposalStore } from "./proposal-service";

const K1 = "11111111-1111-4111-8111-111111111111";
const K2 = "22222222-2222-4222-8222-222222222222";
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

let role: SiteRole | null;
let home: HomeContent;
let sources: ProposalSource[];
let sections: Map<string, HomeSectionKey | null>;
let proposals: HomeProposal[];
let failSave: boolean;

const store: ProposalStore = {
  roleOf: async () => role,
  loadHome: async () => clone(home),
  saveHome: async (next) => { if (failSave) throw new Error("down"); home = clone(next); },
  listSources: async () => sources,
  findSources: async (ids) => sources.filter((s) => ids.includes(s.knowledgeId)),
  loadSections: async () => new Map(sections),
  saveSection: async (id, section) => { sections.set(id, section); },
  insert: async (input) => {
    const row = { ...clone(input), id: `p${proposals.length}`, version: 1, createdAt: "2026-12-28" };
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

const changes = {
  headline: { value: "새 첫 문구", evidence: [K1] },
  intro: { value: "새 소개", evidence: [K1] },
  sections: [{ knowledgeId: K1, section: "know" }],
};

beforeEach(() => {
  role = "admin";
  home = { ...emptyHome(), published: true, headline: "원래 문구", phone: "010-0000-0000" };
  sources = [{ knowledgeId: K1, slug: "s1", title: "공개 글", excerpt: null, category: null, content: "3단계로 일합니다", publishedAt: null, homeSection: null }];
  sections = new Map([[K1, null]]);
  proposals = [];
  failSave = false;
});

describe("홈 수정안", () => {
  it("수정안을 올려도 실제 홈은 그대로다", async () => {
    await createHomeProposal(store, "u", { changes });
    expect(home.headline).toBe("원래 문구");
  });

  it("구성원은 수정안을 다룰 수 없다", async () => {
    role = "staff";
    await expect(createHomeProposal(store, "u", { changes })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listHomeProposals(store, "u")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(reviewHomeProposal(store, "u", "p0", { action: "apply", confirmed: true })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("블로그에 공개되지 않은 근거는 거부한다", async () => {
    await expect(createHomeProposal(store, "u", { changes: { headline: { value: "문구", evidence: [K2] } } })).rejects.toMatchObject({ code: "INVALID_EVIDENCE" });
  });

  it("근거가 없는 항목은 거부한다", async () => {
    await expect(createHomeProposal(store, "u", { changes: { headline: { value: "문구", evidence: [] } } })).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("연락처나 게시 여부는 수정안에 넣을 수 없다", async () => {
    await expect(createHomeProposal(store, "u", { changes: { ...changes, published: false } })).rejects.toMatchObject({ code: "INVALID_INPUT" });
  });

  it("AI에게 연락처를 보내지 않는다", async () => {
    expect(JSON.stringify(await readHomeContext(store, "u"))).not.toContain("010-0000-0000");
  });

  it("근거에 없는 숫자를 표시한다", async () => {
    const p = await createHomeProposal(store, "u", { changes: { intro: { value: "3단계로 99% 개선", evidence: [K1] } } });
    expect(p.items[0].unsupportedNumbers).toEqual(["99"]);
  });

  it("확인 없이는 반영하지 않는다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    await expect(reviewHomeProposal(store, "u", p.id, { action: "apply" })).rejects.toMatchObject({ code: "CONFIRM_REQUIRED" });
  });

  it("고른 항목만 반영한다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    await reviewHomeProposal(store, "u", p.id, { action: "apply", keys: ["headline"], confirmed: true });
    expect([home.headline, home.intro]).toEqual(["새 첫 문구", ""]);
  });

  it("전체 반영은 보류한 항목을 빼고 반영한다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    await reviewHomeProposal(store, "u", p.id, { action: "hold", keys: ["intro"] });
    await reviewHomeProposal(store, "u", p.id, { action: "apply", confirmed: true });
    expect([home.headline, home.intro, sections.get(K1), home.published, home.phone]).toEqual(["새 첫 문구", "", "know", true, "010-0000-0000"]);
  });

  it("반영한 내용을 되돌린다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    await reviewHomeProposal(store, "u", p.id, { action: "apply", confirmed: true });
    const undone = await reviewHomeProposal(store, "u", p.id, { action: "undo", confirmed: true });
    expect([home.headline, sections.get(K1), undone.items[0].state]).toEqual(["원래 문구", null, "pending"]);
  });

  it("반영 뒤 다시 고친 항목은 되돌리지 않는다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    await reviewHomeProposal(store, "u", p.id, { action: "apply", confirmed: true });
    home.headline = "직접 고친 문구";
    await expect(reviewHomeProposal(store, "u", p.id, { action: "undo", confirmed: true })).rejects.toMatchObject({ code: "CHANGED_SINCE_APPLY" });
  });

  it("근거 글이 내려가면 반영하지 않는다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    sources = [];
    await expect(reviewHomeProposal(store, "u", p.id, { action: "apply", confirmed: true })).rejects.toMatchObject({ code: "INVALID_EVIDENCE" });
  });

  it("저장에 실패하면 수정안과 홈 칸을 원래대로 둔다", async () => {
    const p = await createHomeProposal(store, "u", { changes });
    failSave = true;
    await expect(reviewHomeProposal(store, "u", p.id, { action: "apply", confirmed: true })).rejects.toThrow();
    expect([proposals[0].items[0].state, sections.get(K1)]).toEqual(["pending", null]);
  });
});

describe("홈 수정안 MCP 도구", () => {
  async function connect(scopes: string[]) {
    const server = new McpServer({ name: "t", version: "1" });
    registerHomeTools(server, { userId: "u", scopes }, store);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "c", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    return client;
  }
  const body = (res: Awaited<ReturnType<Client["callTool"]>>) => JSON.parse((res.content as { text: string }[])[0].text);

  it("읽기와 올리기 도구만 있다", async () => {
    const { tools } = await (await connect(["mcp:read"])).listTools();
    expect(tools.map((t) => t.name)).toEqual(["home_context", "home_propose"]);
  });

  it("쓰기 권한이 없으면 올리지 않는다", async () => {
    const res = await (await connect(["mcp:read"])).callTool({ name: "home_propose", arguments: { approved: true, changes } });
    expect(body(res).code).toBe("FORBIDDEN");
  });

  it("승인 없이는 올리지 않는다", async () => {
    const res = await (await connect(["mcp:read", "mcp:learn"])).callTool({ name: "home_propose", arguments: { approved: false, changes } });
    expect(body(res).code).toBe("NEEDS_APPROVAL");
  });

  it("올린 수정안은 반영되지 않은 상태로 저장된다", async () => {
    const res = await (await connect(["mcp:read", "mcp:learn"])).callTool({ name: "home_propose", arguments: { approved: true, changes } });
    expect(body(res)).toMatchObject({ applied: false });
    expect(proposals).toHaveLength(1);
  });
});
