import { supabaseAdmin } from "@/lib/supabase";
import { HomeProposalError } from "../home/proposal-rules";
import { proposalStore } from "../home/proposal-store";
import { HOME_UPDATE_CARD } from "./home-update-card";
import type { RequestPatch, RequestStatus, WorkCardDeps, WorkCardStore, Worker, WorkRequest } from "./work-card-service";

const REQUESTS = "cw_work_card_requests";
const WORKERS = "cw_work_card_workers";
const CARD = HOME_UPDATE_CARD.key;

const FIELDS: Record<keyof RequestPatch, string> = {
  status: "status",
  attempts: "attempts",
  claimedBy: "claimed_by",
  claimedAt: "claimed_at",
  leaseExpiresAt: "lease_expires_at",
  proposalId: "proposal_id",
  proposedAt: "proposed_at",
  failureReason: "failure_reason",
};
const REQUEST_COLUMNS = ["id", "requested_by", "version", "created_at", ...(Object.keys(FIELDS) as (keyof RequestPatch)[]).map((key) => FIELDS[key])].join(",");
const WORKER_COLUMNS = "id,user_id,token_prefix,last_seen_at,created_at";

function fail(code?: string): never {
  console.error("[work-cards] 저장소 오류", code);
  throw new HomeProposalError("STORAGE_ERROR", "업무카드를 처리하지 못했습니다. 데이터베이스 업데이트가 필요할 수 있습니다.", 503);
}

type RequestRow = {
  id: string; requested_by: string; status: RequestStatus; attempts: number; claimed_by: string | null; claimed_at: string | null;
  lease_expires_at: string | null; proposal_id: string | null; proposed_at: string | null; failure_reason: string | null;
  version: number; created_at: string;
};
const toRequest = (row: unknown): WorkRequest => {
  const r = row as RequestRow;
  return {
    id: r.id, requestedBy: r.requested_by, status: r.status, attempts: r.attempts, claimedBy: r.claimed_by, claimedAt: r.claimed_at,
    leaseExpiresAt: r.lease_expires_at, proposalId: r.proposal_id, proposedAt: r.proposed_at, failureReason: r.failure_reason,
    version: r.version, createdAt: r.created_at,
  };
};

type WorkerRow = { id: string; user_id: string; token_prefix: string; last_seen_at: string | null; created_at: string };
const toWorker = (r: WorkerRow): Worker => ({ id: r.id, userId: r.user_id, tokenPrefix: r.token_prefix, lastSeenAt: r.last_seen_at, createdAt: r.created_at });

export const workCardStore: WorkCardStore = {
  async insertRequest(requestedBy) {
    const { data, error } = await supabaseAdmin.from(REQUESTS).insert({ card_key: CARD, requested_by: requestedBy }).select(REQUEST_COLUMNS).single();
    if (error?.code === "23505") return null;
    if (error) fail(error.code);
    return toRequest(data);
  },
  async activeRequest() {
    const { data, error } = await supabaseAdmin.from(REQUESTS).select(REQUEST_COLUMNS).eq("card_key", CARD).in("status", ["queued", "processing"]).maybeSingle();
    if (error) fail(error.code);
    return data ? toRequest(data) : null;
  },
  async getRequest(id) {
    const { data, error } = await supabaseAdmin.from(REQUESTS).select(REQUEST_COLUMNS).eq("id", id).maybeSingle();
    if (error) fail(error.code);
    return data ? toRequest(data) : null;
  },
  async listRequests(limit) {
    const { data, error } = await supabaseAdmin.from(REQUESTS).select(REQUEST_COLUMNS).eq("card_key", CARD).order("created_at", { ascending: false }).limit(limit);
    if (error) fail(error.code);
    return (data || []).map(toRequest);
  },
  async updateRequest(id, version, patch) {
    const row: Record<string, unknown> = { version: version + 1, updated_at: new Date().toISOString() };
    for (const key of Object.keys(patch) as (keyof RequestPatch)[]) row[FIELDS[key]] = patch[key];
    const { data, error } = await supabaseAdmin.from(REQUESTS).update(row).eq("id", id).eq("version", version).select(REQUEST_COLUMNS).maybeSingle();
    if (error) fail(error.code);
    return data ? toRequest(data) : null;
  },
  async insertWorker({ userId, tokenHash, tokenPrefix }) {
    const { data, error } = await supabaseAdmin.from(WORKERS).insert({ user_id: userId, token_hash: tokenHash, token_prefix: tokenPrefix }).select(WORKER_COLUMNS).single();
    if (error) fail(error.code);
    return toWorker(data as WorkerRow);
  },
  async listWorkers() {
    const { data, error } = await supabaseAdmin.from(WORKERS).select(WORKER_COLUMNS).is("revoked_at", null).order("created_at", { ascending: false });
    if (error) fail(error.code);
    return (data as WorkerRow[]).map(toWorker);
  },
  async findWorker(tokenHash) {
    const { data, error } = await supabaseAdmin.from(WORKERS).select(WORKER_COLUMNS).eq("token_hash", tokenHash).is("revoked_at", null).maybeSingle();
    if (error) fail(error.code);
    return data ? toWorker(data as WorkerRow) : null;
  },
  async touchWorker(id, at) {
    const { error } = await supabaseAdmin.from(WORKERS).update({ last_seen_at: at }).eq("id", id);
    if (error) fail(error.code);
  },
  async revokeWorker(id, at) {
    const { data, error } = await supabaseAdmin.from(WORKERS).update({ revoked_at: at }).eq("id", id).is("revoked_at", null).select("id");
    if (error) fail(error.code);
    return Boolean(data?.length);
  },
};

export const workCardDeps: WorkCardDeps = { cards: workCardStore, proposals: proposalStore };
