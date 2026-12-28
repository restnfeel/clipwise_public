import { NextRequest, NextResponse } from "next/server";
import { proposalErrorResponse } from "@/lib/home/proposal-http";
import { bearerToken } from "@/lib/mcp/mcp-oauth";
import { pollWorker } from "@/lib/work-cards/work-card-service";
import { workCardDeps } from "@/lib/work-cards/work-card-store";

/** PC 확인 스크립트 전용. 연결 키로는 대기 여부만 알 수 있다. */
export async function POST(request: NextRequest) {
  try {
    return NextResponse.json(await pollWorker(workCardDeps, bearerToken(request) ?? ""), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return proposalErrorResponse(error);
  }
}
