import { NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { proposalErrorResponse } from "@/lib/home/proposal-http";
import { readHomeUpdateCard, requestHomeUpdate } from "@/lib/work-cards/work-card-service";
import { workCardDeps } from "@/lib/work-cards/work-card-store";

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    return NextResponse.json(await readHomeUpdateCard(workCardDeps, auth.userId));
  } catch (error) {
    return proposalErrorResponse(error);
  }
}

export async function POST() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    return NextResponse.json({ request: await requestHomeUpdate(workCardDeps, auth.userId) }, { status: 201 });
  } catch (error) {
    return proposalErrorResponse(error);
  }
}
