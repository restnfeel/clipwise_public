import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { HOME_PROPOSAL_GUIDE, HomeProposalError, itemLabel, proposalChangesSchema } from "../home/proposal-rules";
import { createHomeProposal, readHomeContext, type ProposalStore } from "../home/proposal-service";
import { HOME_UPDATE_CARD, LEASE_MINUTES } from "../work-cards/home-update-card";
import { claimedRequestId, failHomeUpdate, proposeForRequest, takeHomeUpdate, type WorkCardStore } from "../work-cards/work-card-service";

const result = (value: unknown, isError = false) => ({ isError, content: [{ type: "text" as const, text: JSON.stringify(value) }] });

async function run(task: () => Promise<unknown>) {
  try {
    return result(await task());
  } catch (error) {
    if (error instanceof HomeProposalError) return result({ code: error.code, message: error.message }, true);
    return result({ code: "STORAGE_ERROR", message: "홈 수정안 요청을 처리하지 못했습니다." }, true);
  }
}

/** 홈 수정안 도구. 읽기와 수정안 올리기만 있고 반영은 사람이 화면에서 한다. */
export function registerHomeTools(server: McpServer, principal: { userId: string; scopes: string[] }, store: ProposalStore, cards?: WorkCardStore) {
  const deps = cards ? { cards, proposals: store } : null;
  server.registerTool("home_context", {
    title: "홈 내용과 근거 지식 조회",
    description: "현재 홈 내용과 블로그에 공개된 회사 지식을 읽습니다. 여기 나온 knowledgeId 만 홈 수정안의 근거로 쓸 수 있습니다.",
    inputSchema: { limit: z.number().int().min(1).max(50).optional().describe("가져올 지식 수, 기본 20") },
  }, async ({ limit }) => run(async () => ({ resource: "home", ...(await readHomeContext(store, principal.userId, limit || 20)) })));

  server.registerTool("home_propose", {
    title: "홈 수정안 올리기",
    description: `홈 수정안을 저장합니다. 실제 홈은 바뀌지 않고, 대표나 관리자가 사이트 설정 화면에서 확인해 반영합니다. 항목마다 home_context 의 knowledgeId 를 evidence 로 넣어야 하며, 블로그에 공개된 회사 지식이 아니면 거부됩니다. ${HOME_PROPOSAL_GUIDE} 연락처, 사업자 정보, 대표 이미지, 게시 여부는 바꿀 수 없습니다.`,
    inputSchema: {
      approved: z.boolean().describe("사용자가 수정안 작성을 요청했으면 true"),
      summary: z.string().max(500).optional().describe("무엇을 왜 바꾸는지 한두 문장"),
      requestId: z.string().uuid().optional().describe("home_request_take 로 가져온 업무카드 요청"),
      changes: proposalChangesSchema,
    },
  }, async ({ approved, summary, requestId, changes }) => {
    if (!principal.scopes.includes("mcp:learn")) return result({ code: "FORBIDDEN", message: "mcp:learn 권한이 필요합니다." }, true);
    if (!approved) return result({ code: "NEEDS_APPROVAL", message: "approved:true가 필요합니다." }, true);
    return run(async () => {
      const linked = deps ? requestId ?? await claimedRequestId(deps, principal.userId) : null;
      const proposal = deps && linked
        ? await proposeForRequest(deps, principal.userId, linked, { summary, changes })
        : await createHomeProposal(store, principal.userId, { summary, changes });
      const warnings = proposal.items.filter((item) => item.unsupportedNumbers.length)
        .map((item) => `${itemLabel(item)}: 근거에서 찾지 못한 숫자 ${item.unsupportedNumbers.join(", ")}`);
      return {
        resource: "home",
        proposalId: proposal.id,
        items: proposal.items.map(itemLabel),
        warnings,
        applied: false,
        ...(linked ? { requestId: linked } : {}),
        next: linked ? "업무카드 화면에서 수정안을 확인하고 반영해 주세요." : "사이트 설정의 '홈 수정안'에서 확인하고 반영해 주세요.",
      };
    });
  });

  if (!deps) return;

  const guard = (approved: boolean) => {
    if (!principal.scopes.includes("mcp:learn")) return result({ code: "FORBIDDEN", message: "mcp:learn 권한이 필요합니다." }, true);
    if (!approved) return result({ code: "NEEDS_APPROVAL", message: "approved:true가 필요합니다." }, true);
    return null;
  };

  server.registerTool("home_request_take", {
    title: "홈 업데이트 요청 가져오기",
    description: `업무카드 대기열에서 요청 하나를 가져옵니다. 없으면 request 가 null 입니다. 가져온 뒤 ${LEASE_MINUTES}분 안에 home_propose 에 requestId 를 넣어 수정안을 올리세요.`,
    inputSchema: { approved: z.boolean().describe("사용자가 업무카드 처리를 맡겼으면 true") },
  }, async ({ approved }) => guard(approved) ?? run(async () => {
    const request = await takeHomeUpdate(deps, principal.userId);
    return {
      resource: "work_card",
      card: HOME_UPDATE_CARD.key,
      request: request ? { requestId: request.id, requestedAt: request.createdAt, deadline: request.leaseExpiresAt, attempt: request.attempts } : null,
      rules: HOME_UPDATE_CARD.facts.map((fact) => `${fact.label}: ${fact.value}`),
      guide: HOME_PROPOSAL_GUIDE,
    };
  }));

  server.registerTool("home_request_fail", {
    title: "홈 업데이트 요청 실패 알리기",
    description: "가져온 요청의 수정안을 만들 수 없을 때 이유를 남기고 끝냅니다.",
    inputSchema: {
      approved: z.boolean().describe("사용자가 업무카드 처리를 맡겼으면 true"),
      requestId: z.string().uuid(),
      reason: z.string().min(1).max(300).describe("화면에 보일 쉬운 말 이유"),
    },
  }, async ({ approved, requestId, reason }) => guard(approved) ?? run(async () => {
    const request = await failHomeUpdate(deps, principal.userId, requestId, reason);
    return { resource: "work_card", requestId: request.id, status: request.status };
  }));
}
