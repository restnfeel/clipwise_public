import { NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { proposalErrorResponse } from "@/lib/home/proposal-http";
import { listHomeProposals } from "@/lib/home/proposal-service";
import { proposalStore } from "@/lib/home/proposal-store";

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    return NextResponse.json(await listHomeProposals(proposalStore, auth.userId));
  } catch (error) {
    return proposalErrorResponse(error);
  }
}
