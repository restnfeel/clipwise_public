import { beforeEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerBlogTools } from "../mcp/blog-tools";
import { BlogPublishError } from "./blog-publish-error";
import {
  listBlogPublishPending,
  publishMarkedKnowledgeToBlog,
  setBlogPublishEligible,
  type BlogPublishItem,
  type BlogPublishStore,
} from "./blog-publish-service";

const MARKED = "11111111-1111-4111-8111-111111111111";
const PLAIN = "22222222-2222-4222-8222-222222222222";
const PRIVATE = "33333333-3333-4333-8333-333333333333";

let role: string | null;
let items: BlogPublishItem[];
let published: string[];

const store: BlogPublishStore = {
  roleOf: async () => role,
  readItem: async (_userId, itemId) => items.find((item) => item.id === itemId) || null,
  setEligible: async (item, eligible) => {
    item.blog_publish_eligible = eligible;
    return item;
  },
  listReadable: async () => items,
  publish: async (_userId, itemId) => {
    published.push(itemId);
    return { archive: { status: "published" }, completed: ["블로그 공개"] };
  },
};

beforeEach(() => {
  role = "representative";
  published = [];
  items = [
    { id: MARKED, workspace_id: "w", title: "설치 안내", summary: "순서", body: "설치 방법", status: "draft", knowledge_scope: "personal", blog_publish_eligible: true, topics: ["설치"] },
    { id: PLAIN, workspace_id: "w", title: "내부 메모", summary: "", body: "아직 표시 안 함", status: "draft", knowledge_scope: "personal", blog_publish_eligible: false, topics: [] },
    { id: PRIVATE, workspace_id: "w", title: "연락 기록", summary: "", body: "메일 hello@example.com", status: "draft", knowledge_scope: "personal", blog_publish_eligible: true, topics: [] },
  ];
});

describe("블로그 공개 가능 표시와 발행", () => {
  it("표시한 지식만 하루 확인 목록에 나온다", async () => {
    const pending = await listBlogPublishPending("u", store);
    expect(pending.map((item) => item.id).sort()).toEqual([MARKED, PRIVATE].sort());
    expect(pending.find((item) => item.id === PLAIN)).toBeUndefined();
  });

  it("표시 없는 지식 발행 요청은 거부된다", async () => {
    await expect(publishMarkedKnowledgeToBlog("u", PLAIN, true, store)).rejects.toMatchObject({ code: "NOT_MARKED" });
    expect(published).toEqual([]);
  });

  it("개인정보가 있는 본문은 발행이 거부된다", async () => {
    await expect(publishMarkedKnowledgeToBlog("u", PRIVATE, true, store)).rejects.toMatchObject({ code: "PERSONAL_INFO" });
    expect(published).toEqual([]);
  });

  it("소유자나 관리자가 아니면 거부된다", async () => {
    role = "staff";
    await expect(publishMarkedKnowledgeToBlog("u", MARKED, true, store)).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(listBlogPublishPending("u", store)).rejects.toBeInstanceOf(BlogPublishError);
  });

  it("확인 없이는 발행하지 않는다", async () => {
    await expect(publishMarkedKnowledgeToBlog("u", MARKED, false, store)).rejects.toMatchObject({ code: "CONFIRM_REQUIRED" });
    expect(published).toEqual([]);
  });

  it("표시한 지식은 확인 뒤 발행한다", async () => {
    await publishMarkedKnowledgeToBlog("u", MARKED, true, store);
    expect(published).toEqual([MARKED]);
  });

  it("리드 기록은 표시하지 못한다", async () => {
    items[1] = { ...items[1], category: { name: "영업 리드" } };
    await expect(setBlogPublishEligible("u", PLAIN, true, store)).rejects.toMatchObject({ code: "LEAD_RECORD" });
  });
});

describe("블로그 발행 MCP 도구", () => {
  async function connect(scopes: string[]) {
    const server = new McpServer({ name: "t", version: "1" });
    registerBlogTools(server, { userId: "u", scopes }, store);
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "c", version: "1" });
    await Promise.all([server.connect(a), client.connect(b)]);
    return client;
  }
  const body = (res: Awaited<ReturnType<Client["callTool"]>>) => JSON.parse((res.content as { text: string }[])[0].text);

  it("조회와 발행 도구가 있다", async () => {
    const { tools } = await (await connect(["mcp:read"])).listTools();
    expect(tools.map((tool) => tool.name)).toEqual(["blog_publish_pending", "blog_publish"]);
  });

  it("확인 없이는 발행 도구가 거부한다", async () => {
    const res = await (await connect(["mcp:read", "mcp:learn"])).callTool({ name: "blog_publish", arguments: { itemId: MARKED, confirmed: false } });
    expect(body(res).code).toBe("CONFIRM_REQUIRED");
    expect(published).toEqual([]);
  });
});
