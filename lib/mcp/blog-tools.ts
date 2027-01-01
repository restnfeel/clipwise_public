import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { BlogPublishError } from "../knowledge/blog-publish-error";
import { listBlogPublishPending, publishMarkedKnowledgeToBlog, type BlogPublishStore } from "../knowledge/blog-publish-service";

const result = (value: unknown, isError = false) => ({ isError, content: [{ type: "text" as const, text: JSON.stringify(value) }] });

async function run(task: () => Promise<unknown>) {
  try {
    return result(await task());
  } catch (error) {
    if (error instanceof BlogPublishError) return result({ code: error.code, message: error.message, completed: error.completed }, true);
    return result({ code: "STORAGE_ERROR", message: "블로그 공개 요청을 처리하지 못했습니다." }, true);
  }
}

/** 대표·관리자만 쓰는 블로그 발행 도구. 표시된 지식만, 확인과 개인정보 검사 뒤에 공개한다. */
export function registerBlogTools(server: McpServer, principal: { userId: string; scopes: string[] }, store: BlogPublishStore) {
  server.registerTool("blog_publish_pending", {
    title: "표시됐지만 아직 공개 안 된 지식",
    description: "사람이 블로그 공개 가능으로 표시했고 아직 블로그에 없는 지식을 조회합니다. 하루 한 번 확인할 때 씁니다. 본문은 돌려주지 않습니다.",
    inputSchema: {},
  }, async () => run(async () => ({ resource: "blog", items: await listBlogPublishPending(principal.userId, store) })));

  server.registerTool("blog_publish", {
    title: "표시된 지식 블로그 공개",
    description: "블로그 공개 가능으로 표시된 지식만 공개합니다. 대표와 관리자만 쓰며 confirmed:true 가 필요합니다. 개인정보나 리드 기록이 있으면 거부합니다. 표시되지 않은 지식은 공개하지 않습니다.",
    inputSchema: {
      itemId: z.string().uuid().describe("공개할 지식 id"),
      confirmed: z.boolean().describe("사람이 블로그 공개를 확인했으면 true"),
    },
  }, async ({ itemId, confirmed }) => {
    if (!principal.scopes.includes("mcp:learn")) return result({ code: "FORBIDDEN", message: "mcp:learn 권한이 필요합니다." }, true);
    if (!confirmed) return result({ code: "CONFIRM_REQUIRED", message: "블로그 공개 전에 확인이 필요합니다." }, true);
    return run(async () => ({ resource: "blog", ...(await publishMarkedKnowledgeToBlog(principal.userId, itemId, true, store) as object) }));
  });
}
