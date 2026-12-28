import { NextResponse } from "next/server";
import { HomeProposalError } from "./proposal-rules";

export function proposalErrorResponse(error: unknown) {
  if (error instanceof HomeProposalError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  console.error("[home-proposals] 처리 실패");
  return NextResponse.json({ error: "홈 수정안을 처리하지 못했습니다.", code: "STORAGE_ERROR" }, { status: 500 });
}
