import { createHash, randomBytes } from "node:crypto";
import { canEditHome } from "../home/home-access";
import { HomeProposalError, type HomeProposal } from "../home/proposal-rules";
import { createHomeProposal, type ProposalStore } from "../home/proposal-service";
import { HOME_UPDATE_CARD, LEASE_MINUTES, MAX_ATTEMPTS, WORKER_OFFLINE_MINUTES } from "./home-update-card";

export type RequestStatus = "queued" | "processing" | "proposed" | "failed" | "cancelled";

export type WorkRequest = {
  id: string;
  requestedBy: string;
  status: RequestStatus;
  attempts: number;
  claimedBy: string | null;
  claimedAt: string | null;
  leaseExpiresAt: string | null;
  proposalId: string | null;
  proposedAt: string | null;
  failureReason: string | null;
  version: number;
  createdAt: string;
};

export type RequestPatch = Partial<Omit<WorkRequest, "id" | "requestedBy" | "version" | "createdAt">>;

export type Worker = { id: string; userId: string; tokenPrefix: string; lastSeenAt: string | null; createdAt: string };

export type WorkCardStore = {
  /** 진행 중인 요청이 이미 있으면 null. */
  insertRequest(requestedBy: string): Promise<WorkRequest | null>;
  activeRequest(): Promise<WorkRequest | null>;
  getRequest(id: string): Promise<WorkRequest | null>;
  listRequests(limit: number): Promise<WorkRequest[]>;
  updateRequest(id: string, version: number, patch: RequestPatch): Promise<WorkRequest | null>;
  insertWorker(input: { userId: string; tokenHash: string; tokenPrefix: string }): Promise<Worker>;
  listWorkers(): Promise<Worker[]>;
  findWorker(tokenHash: string): Promise<Worker | null>;
  touchWorker(id: string, at: string): Promise<void>;
  revokeWorker(id: string, at: string): Promise<boolean>;
};

export type WorkCardDeps = { cards: WorkCardStore; proposals: ProposalStore; now?: () => Date };

const clock = (deps: WorkCardDeps) => (deps.now ? deps.now() : new Date());
const minutes = (n: number) => n * 60_000;

async function requireEditor(deps: WorkCardDeps, userId: string) {
  if (!canEditHome(await deps.proposals.roleOf(userId))) throw new HomeProposalError("FORBIDDEN", "업무카드는 대표와 관리자만 쓸 수 있습니다.", 403);
}

/** 가져간 뒤 멈춘 요청은 다시 대기로 돌리거나 실패로 끝낸다. */
async function currentRequest(deps: WorkCardDeps) {
  const active = await deps.cards.activeRequest();
  if (!active || active.status !== "processing" || !active.leaseExpiresAt) return active;
  if (new Date(active.leaseExpiresAt).getTime() > clock(deps).getTime()) return active;
  const reason = `${LEASE_MINUTES}분 안에 수정안이 오지 않았습니다.`;
  if (active.attempts >= MAX_ATTEMPTS) {
    await deps.cards.updateRequest(active.id, active.version, { status: "failed", leaseExpiresAt: null, failureReason: `${MAX_ATTEMPTS}번 시도했지만 ${reason}` });
    return null;
  }
  const requeued = await deps.cards.updateRequest(active.id, active.version, { status: "queued", claimedBy: null, leaseExpiresAt: null, failureReason: `${reason} 다시 기다립니다.` });
  return requeued ?? deps.cards.activeRequest();
}

export async function requestHomeUpdate(deps: WorkCardDeps, userId: string) {
  await requireEditor(deps, userId);
  if (await currentRequest(deps)) throw new HomeProposalError("ALREADY_REQUESTED", "이미 진행 중인 요청이 있습니다.", 409);
  if (!(await deps.proposals.listSources(1)).length) throw new HomeProposalError("NO_SOURCES", "블로그에 공개한 회사 지식이 있어야 요청할 수 있습니다.", 409);
  const created = await deps.cards.insertRequest(userId);
  if (!created) throw new HomeProposalError("ALREADY_REQUESTED", "이미 진행 중인 요청이 있습니다.", 409);
  return created;
}

export async function cancelHomeUpdate(deps: WorkCardDeps, userId: string, id: string) {
  await requireEditor(deps, userId);
  const request = await deps.cards.getRequest(id);
  if (!request) throw new HomeProposalError("NOT_FOUND", "요청을 찾지 못했습니다.", 404);
  if (request.status !== "queued" && request.status !== "processing") throw new HomeProposalError("INVALID_STATE", "이미 끝난 요청입니다.", 409);
  const saved = await deps.cards.updateRequest(id, request.version, { status: "cancelled", leaseExpiresAt: null });
  if (!saved) throw new HomeProposalError("CONFLICT", "요청 상태가 바뀌었습니다. 새로 고쳐 주세요.", 409);
  return saved;
}

export async function takeHomeUpdate(deps: WorkCardDeps, userId: string) {
  await requireEditor(deps, userId);
  const active = await currentRequest(deps);
  if (!active || active.status !== "queued") return null;
  const now = clock(deps);
  return deps.cards.updateRequest(active.id, active.version, {
    status: "processing",
    attempts: active.attempts + 1,
    claimedBy: userId,
    claimedAt: now.toISOString(),
    leaseExpiresAt: new Date(now.getTime() + minutes(LEASE_MINUTES)).toISOString(),
    failureReason: null,
  });
}

async function claimedRequest(deps: WorkCardDeps, userId: string, id: string) {
  await requireEditor(deps, userId);
  await currentRequest(deps);
  const request = await deps.cards.getRequest(id);
  if (!request || request.status !== "processing" || request.claimedBy !== userId) {
    throw new HomeProposalError("REQUEST_CLOSED", "이 요청은 이미 끝났거나 다른 곳에서 처리 중입니다.", 409);
  }
  return request;
}

/** AI가 requestId 를 빠뜨려도 자기가 가져간 요청에 이어 붙인다. */
export async function claimedRequestId(deps: WorkCardDeps, userId: string) {
  const active = await currentRequest(deps);
  return active?.status === "processing" && active.claimedBy === userId ? active.id : null;
}

export async function proposeForRequest(deps: WorkCardDeps, userId: string, id: string, input: { summary?: string; changes: unknown }) {
  const request = await claimedRequest(deps, userId, id);
  const proposal = await createHomeProposal(deps.proposals, userId, input);
  const saved = await deps.cards.updateRequest(id, request.version, {
    status: "proposed", proposalId: proposal.id, proposedAt: clock(deps).toISOString(), leaseExpiresAt: null, failureReason: null,
  });
  if (!saved) throw new HomeProposalError("REQUEST_CLOSED", "요청 상태가 바뀌어 연결하지 못했습니다. 수정안은 저장됐습니다.", 409);
  return proposal;
}

export async function failHomeUpdate(deps: WorkCardDeps, userId: string, id: string, reason: string) {
  const request = await claimedRequest(deps, userId, id);
  const saved = await deps.cards.updateRequest(id, request.version, { status: "failed", leaseExpiresAt: null, failureReason: reason.trim().slice(0, 300) || "이유를 알 수 없습니다." });
  if (!saved) throw new HomeProposalError("CONFLICT", "요청 상태가 바뀌었습니다.", 409);
  return saved;
}

export function hashWorkerToken(token: string) {
  return createHash("sha256").update(token.trim(), "utf8").digest("hex");
}

export async function issueWorkerToken(deps: WorkCardDeps, userId: string) {
  await requireEditor(deps, userId);
  const token = `cw_card_${randomBytes(32).toString("base64url")}`;
  const worker = await deps.cards.insertWorker({ userId, tokenHash: hashWorkerToken(token), tokenPrefix: token.slice(0, 14) });
  return { token, worker };
}

export async function revokeWorkerToken(deps: WorkCardDeps, userId: string, id: string) {
  await requireEditor(deps, userId);
  if (!(await deps.cards.revokeWorker(id, clock(deps).toISOString()))) throw new HomeProposalError("NOT_FOUND", "연결을 찾지 못했습니다.", 404);
}

/** PC 확인 스크립트용. 대기 중인 요청이 있는지만 알려 준다. */
export async function pollWorker(deps: WorkCardDeps, token: string) {
  const worker = token.startsWith("cw_card_") ? await deps.cards.findWorker(hashWorkerToken(token)) : null;
  if (!worker || !canEditHome(await deps.proposals.roleOf(worker.userId))) throw new HomeProposalError("UNAUTHORIZED", "연결 키가 올바르지 않습니다.", 401);
  await deps.cards.touchWorker(worker.id, clock(deps).toISOString());
  const active = await currentRequest(deps);
  const pending = active?.status === "queued";
  return { card: HOME_UPDATE_CARD.key, pending, ticket: pending && active ? `${active.id}:${active.attempts}` : null };
}

export type RequestView = WorkRequest & {
  state: "queued" | "processing" | "proposed" | "applied" | "held" | "failed" | "cancelled";
  reviewedAt: string | null;
};

export function requestView(request: WorkRequest, proposal: HomeProposal | null): RequestView {
  if (request.status !== "proposed" || !proposal) return { ...request, state: request.status, reviewedAt: null };
  const items = proposal.items;
  const reviewed = items.map((item) => item.reviewedAt).filter((at): at is string => Boolean(at)).sort();
  const state = items.some((item) => item.state === "pending") ? "proposed" : items.some((item) => item.state === "applied") ? "applied" : "held";
  return { ...request, state, reviewedAt: reviewed.length ? reviewed[reviewed.length - 1] : null };
}

export function waitingReason(workers: Worker[], now: Date, queued?: WorkRequest) {
  if (!workers.length) return "아직 내 PC를 연결하지 않았습니다. 아래 '내 PC 연결하기'를 따라 해 주세요.";
  const seen = workers.map((w) => (w.lastSeenAt ? new Date(w.lastSeenAt).getTime() : 0)).reduce((a, b) => Math.max(a, b), 0);
  if (!seen) return "연결 키는 만들었지만 내 PC가 아직 한 번도 확인하러 오지 않았습니다. PC 설정을 마쳐 주세요.";
  if (now.getTime() - seen > minutes(WORKER_OFFLINE_MINUTES)) return "내 PC가 꺼져 있거나 OpenBot이 닫혀 있는 것 같습니다. PC와 OpenBot을 켜면 이어서 가져갑니다.";
  const since = queued ? new Date(queued.claimedAt ?? queued.createdAt).getTime() : now.getTime();
  if (now.getTime() - since > minutes(queued?.claimedAt ? LEASE_MINUTES + 30 : 30)) {
    return "내 PC는 켜져 있지만 AI가 요청을 가져가지 않았습니다. OpenBot 루틴과 MCP 연결을 확인해 주세요.";
  }
  return "내 PC가 곧 가져갑니다.";
}

export async function readHomeUpdateCard(deps: WorkCardDeps, userId: string) {
  await requireEditor(deps, userId);
  await currentRequest(deps);
  const [requests, workers] = await Promise.all([deps.cards.listRequests(10), deps.cards.listWorkers()]);
  const views = await Promise.all(requests.map(async (request) => requestView(request, request.proposalId ? await deps.proposals.get(request.proposalId) : null)));
  const now = clock(deps);
  const lastSeenAt = workers.map((w) => w.lastSeenAt).filter((at): at is string => Boolean(at)).sort().pop() ?? null;
  return {
    requests: views,
    workers: workers.map(({ id, tokenPrefix, lastSeenAt: seen, createdAt }) => ({ id, tokenPrefix, lastSeenAt: seen, createdAt })),
    online: Boolean(lastSeenAt && now.getTime() - new Date(lastSeenAt).getTime() <= minutes(WORKER_OFFLINE_MINUTES)),
    lastSeenAt,
    waitingReason: waitingReason(workers, now, requests.find((r) => r.status === "queued")),
  };
}
