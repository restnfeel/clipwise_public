import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { NextRequest } from "next/server";
import { listStoredTiroNotes, searchStoredTiroNotes, syncTiroNotes } from "@/lib/tiro/clipwise-tiro";
import { listKnowledgeItems } from "@/lib/knowledge/knowledge-service";
import { knowledgeReadAccess } from "@/lib/knowledge/knowledge-access";
import { attachKnowledgeAuthors, createWorkKnowledge, KnowledgeWriteError } from "@/lib/knowledge/knowledge-write";
import { searchKnowledgeResult } from "@/lib/knowledge/work-knowledge";
import { presentKnowledgeForViewer } from "@/lib/knowledge/share-knowledge-rules";
import { applyMcpCors, mcpCorsPreflight, mcpResourceForRequest, mcpWwwAuthenticate } from "@/lib/mcp/mcp-http";
import { bearerToken } from "@/lib/mcp/mcp-oauth";
import { verifyMcpAccessToken } from "@/lib/mcp/mcp-oauth-store";
import { workspaceIdsForUser } from "@/lib/connector/workspace-scope";
import { loadSiteBrand } from "@/lib/branding/site-settings";
import { canEditHome } from "@/lib/home/home-access";
import { proposalStore } from "@/lib/home/proposal-store";
import { registerHomeTools } from "@/lib/mcp/home-tools";
import { registerBlogTools } from "@/lib/mcp/blog-tools";
import { canMarkBlogPublish } from "@/lib/knowledge/blog-publish-rules";
import { blogPublishStore } from "@/lib/knowledge/blog-publish-store";
import { workCardStore } from "@/lib/work-cards/work-card-store";

export const maxDuration = 60;
function result(value: unknown, isError = false) { return { isError, content: [{ type: "text" as const, text: JSON.stringify(value) }] }; }
async function createServer(principal: { userId: string; workspaceIds: string[]; knowledgeWorkspaceIds: string[]; ownWorkspaceIds: string[]; canViewStaff: boolean; canEditHome: boolean; canPublishBlog: boolean; scopes: string[] }) {
  const server = new McpServer({ name: (await loadSiteBrand()).brandName, version: "1.0.0" });
  const workspaceIds = principal.workspaceIds;
  server.registerTool("tiro_context", { title: "Tiro 노트 조회", description: "본인 workspace의 Tiro 노트를 조회합니다.", inputSchema: { limit: z.number().int().min(1).max(50).optional() } }, async ({ limit }) => result({ resource: "tiro", notes: await listStoredTiroNotes({ limit: limit || 10, workspaceIds }) }));
  server.registerTool("tiro_search", { title: "Tiro 노트 검색", description: "본인 workspace의 Tiro 노트를 검색합니다.", inputSchema: { query: z.string().min(1).max(2000), limit: z.number().int().min(1).max(50).optional() } }, async ({ query, limit }) => result({ resource: "tiro", query, notes: await searchStoredTiroNotes(query, { limit: limit || 10, workspaceIds }) }));
  server.registerTool("tiro_sync", { title: "Tiro 동기화", description: "승인된 경우 본인의 Tiro 원본을 동기화합니다.", inputSchema: { approved: z.boolean() } }, async ({ approved }) => {
    if (!principal.scopes.includes("mcp:learn")) return result({ code: "FORBIDDEN", message: "mcp:learn 권한이 필요합니다." }, true);
    if (!approved) return result({ code: "NEEDS_APPROVAL", message: "approved:true가 필요합니다." }, true);
    const workspaceId = workspaceIds[0];
    if (!workspaceId) return result({ code: "WORKSPACE_REQUIRED", message: "개인 workspace가 없습니다." }, true);
    return result({ resource: "tiro", sync: await syncTiroNotes({ workspaceId, userId: principal.userId }) });
  });
  server.registerTool("knowledge_search", { title: "지식 검색", description: "내 업무 지식과 회사 지식을 검색합니다. 초안도 작성자 본인은 찾을 수 있습니다. 없으면 없다고 답합니다.", inputSchema: { query: z.string().min(1).max(2000), limit: z.number().int().min(1).max(50).optional() } }, async ({ query, limit }) => {
    const items = presentKnowledgeForViewer(await attachKnowledgeAuthors(await listKnowledgeItems({ workspaceIds: principal.knowledgeWorkspaceIds, includeCompany: true, query, limit: limit || 20 }), principal.canViewStaff), { userId: principal.userId, canViewStaff: principal.canViewStaff, ownWorkspaceIds: principal.ownWorkspaceIds });
    return result({ resource: "knowledge", ...searchKnowledgeResult(query, items) });
  });
  server.registerTool("knowledge_apply", { title: "지식 draft 저장", description: "승인된 지식 draft를 본인 업무 지식에 저장합니다. 작성자가 확인하기 전에는 초안입니다.", inputSchema: { approved: z.boolean(), title: z.string().min(1).max(300), body: z.string().min(1), summary: z.string().max(5000).optional(), acknowledgeSecret: z.boolean().optional() } }, async ({ approved, title, body, summary, acknowledgeSecret }) => {
    if (!principal.scopes.includes("mcp:learn")) return result({ code: "FORBIDDEN", message: "mcp:learn 권한이 필요합니다." }, true);
    if (!approved) return result({ code: "NEEDS_APPROVAL", message: "approved:true가 필요합니다." }, true);
    try {
      const item = await createWorkKnowledge({ userId: principal.userId, title, body, summary, source: "mcp", acknowledgeSecret });
      return result({ resource: "knowledge", applied: true, item });
    } catch (error) {
      if (error instanceof KnowledgeWriteError) return result({ code: error.code, message: error.message }, true);
      return result({ code: "STORAGE_ERROR", message: "지식 draft를 저장하지 못했습니다." }, true);
    }
  });
  if (principal.canEditHome) registerHomeTools(server, principal, proposalStore, workCardStore);
  if (principal.canPublishBlog) registerBlogTools(server, principal, blogPublishStore);
  return server;
}
async function handle(request: NextRequest) {
  if (request.method === "OPTIONS") return mcpCorsPreflight();
  const token = bearerToken(request);
  const principal = token ? await verifyMcpAccessToken(token) : null;
  if (!principal || principal.resource !== mcpResourceForRequest(request)) return applyMcpCors(Response.json({ error: "unauthorized", message: "MCP 로그인이 필요합니다." }, { status: 401, headers: { "WWW-Authenticate": mcpWwwAuthenticate(request) } }));
  const workspaceIds = await workspaceIdsForUser(principal.userId);
  const knowledgeAccess = await knowledgeReadAccess(principal.userId);
  if (!workspaceIds.length || !principal.scopes.includes("mcp:read")) return applyMcpCors(Response.json({ error: "unauthorized" }, { status: 401 }));
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await (await createServer({ ...principal, workspaceIds, knowledgeWorkspaceIds: knowledgeAccess.workspaceIds, ownWorkspaceIds: knowledgeAccess.ownWorkspaceIds, canViewStaff: knowledgeAccess.canViewStaff, canEditHome: canEditHome(knowledgeAccess.role), canPublishBlog: canMarkBlogPublish(knowledgeAccess.role) })).connect(transport);
  return applyMcpCors(await transport.handleRequest(request));
}
export const GET = handle;
export const POST = handle;
export const DELETE = handle;
