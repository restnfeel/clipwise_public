import { z } from "zod";
import type { SiteRole } from "../members/roles";
import { HOME_SECTIONS, homeContentSchema, type HomeContent, type HomeSectionKey } from "./content";
import { canEditHome } from "./home-access";
import {
  buildProposalItems, evidenceIds, homeForAgent, HOME_PROPOSAL_GUIDE, HomeProposalError, itemLabel,
  proposalChangesSchema, proposalEvidenceIds, sameValue,
  type HomeProposal, type ProposalItem, type ProposalSource,
} from "./proposal-rules";

export type ProposalStore = {
  roleOf(userId: string): Promise<SiteRole | null>;
  loadHome(): Promise<HomeContent>;
  saveHome(home: HomeContent, userId: string): Promise<void>;
  /** 블로그에 공개된 회사 지식만 돌려준다. */
  listSources(limit: number): Promise<ProposalSource[]>;
  findSources(ids: string[]): Promise<ProposalSource[]>;
  loadSections(ids: string[]): Promise<Map<string, HomeSectionKey | null>>;
  saveSection(id: string, section: HomeSectionKey | null): Promise<void>;
  insert(input: { createdBy: string; summary: string; items: ProposalItem[] }): Promise<HomeProposal>;
  list(limit: number): Promise<HomeProposal[]>;
  get(id: string): Promise<HomeProposal | null>;
  /** version 이 같을 때만 바꾸고 아니면 null. */
  update(id: string, version: number, items: ProposalItem[]): Promise<HomeProposal | null>;
};

export const reviewSchema = z.object({
  action: z.enum(["apply", "hold", "undo"]),
  keys: z.array(z.string().min(1).max(80)).min(1).max(20).optional(),
  confirmed: z.boolean().optional(),
});
export type ReviewInput = z.infer<typeof reviewSchema>;

async function requireEditor(store: ProposalStore, userId: string) {
  if (!canEditHome(await store.roleOf(userId))) throw new HomeProposalError("FORBIDDEN", "홈 수정안은 대표와 관리자만 다룰 수 있습니다.", 403);
}

async function sourceMap(store: ProposalStore, ids: string[]) {
  const found = ids.length ? await store.findSources(ids) : [];
  return new Map(found.map((source) => [source.knowledgeId, source]));
}

export async function readHomeContext(store: ProposalStore, userId: string, limit = 20) {
  await requireEditor(store, userId);
  const [home, sources] = await Promise.all([store.loadHome(), store.listSources(limit)]);
  return {
    home: homeForAgent(home),
    sections: HOME_SECTIONS.map(({ key, label }) => ({ key, label })),
    knowledge: sources.map((source) => ({ ...source, content: source.content.slice(0, 4000) })),
    rules: HOME_PROPOSAL_GUIDE,
  };
}

export async function createHomeProposal(store: ProposalStore, userId: string, input: { summary?: string; changes: unknown }) {
  await requireEditor(store, userId);
  const parsed = proposalChangesSchema.safeParse(input.changes);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HomeProposalError("INVALID_INPUT", `수정안 형식을 확인해 주세요: ${issue?.path.join(".") || "changes"} ${issue?.message || ""}`.trim());
  }
  const items = buildProposalItems(parsed.data, await sourceMap(store, proposalEvidenceIds(parsed.data)));
  return store.insert({ createdBy: userId, summary: (input.summary || "").trim().slice(0, 500), items });
}

export type ProposalView = HomeProposal & { current: Record<string, unknown> };

export async function listHomeProposals(store: ProposalStore, userId: string) {
  await requireEditor(store, userId);
  const [home, proposals] = await Promise.all([store.loadHome(), store.list(10)]);
  const sectionIds = Array.from(new Set(proposals.flatMap((p) => p.items.flatMap((item) => (item.field === "section" ? [item.knowledgeId] : [])))));
  const sections = sectionIds.length ? await store.loadSections(sectionIds) : new Map<string, HomeSectionKey | null>();
  const views: ProposalView[] = proposals.map((proposal) => ({
    ...proposal,
    current: Object.fromEntries(proposal.items.map((item) => [item.key, currentValue(item, home, sections)])),
  }));
  return { published: home.published, proposals: views };
}

function currentValue(item: ProposalItem, home: HomeContent, sections: Map<string, HomeSectionKey | null>) {
  return item.field === "section" ? sections.get(item.knowledgeId) ?? null : home[item.field];
}

const ALLOWED_FROM: Record<ReviewInput["action"], ProposalItem["state"][]> = {
  apply: ["pending", "held"],
  hold: ["pending"],
  undo: ["applied"],
};

export async function reviewHomeProposal(store: ProposalStore, userId: string, id: string, input: ReviewInput) {
  await requireEditor(store, userId);
  if (input.action !== "hold" && input.confirmed !== true) throw new HomeProposalError("CONFIRM_REQUIRED", "확인한 뒤에 진행해 주세요.");
  const proposal = await store.get(id);
  if (!proposal) throw new HomeProposalError("NOT_FOUND", "수정안을 찾지 못했습니다.", 404);

  const from = ALLOWED_FROM[input.action];
  const targets = input.keys
    ? Array.from(new Set(input.keys)).map((key) => {
      const item = proposal.items.find((entry) => entry.key === key);
      if (!item) throw new HomeProposalError("NOT_FOUND", "수정안 항목을 찾지 못했습니다.", 404);
      if (!from.includes(item.state)) throw new HomeProposalError("INVALID_STATE", `${itemLabel(item)} 항목은 지금 이 작업을 할 수 없습니다.`, 409);
      return item;
    })
    // 전체 반영은 보류한 항목을 건드리지 않는다.
    : proposal.items.filter((item) => item.state === from[0]);
  if (!targets.length) throw new HomeProposalError("NOTHING_TO_DO", "처리할 항목이 없습니다.", 409);

  const stamp = { reviewedBy: userId, reviewedAt: new Date().toISOString() };
  const replace = (changed: ProposalItem[]) => proposal.items.map((item) => changed.find((next) => next.key === item.key) ?? item);

  if (input.action === "hold") {
    return claim(store, proposal, replace(targets.map((item) => ({ ...item, ...stamp, state: "held" as const }))));
  }

  const home = await store.loadHome();
  const sectionIds = targets.flatMap((item) => (item.field === "section" ? [item.knowledgeId] : []));
  const sections = sectionIds.length ? await store.loadSections(sectionIds) : new Map<string, HomeSectionKey | null>();

  if (input.action === "apply") {
    const ids = evidenceIds(targets);
    const sources = await sourceMap(store, ids);
    const missing = targets.find((item) => evidenceIds([item]).some((ref) => !sources.has(ref)));
    if (missing) throw new HomeProposalError("INVALID_EVIDENCE", `${itemLabel(missing)} 항목의 근거 지식이 더 이상 블로그에 공개돼 있지 않습니다.`, 409);
  } else {
    const moved = targets.find((item) => !sameValue(currentValue(item, home, sections), item.value));
    if (moved) throw new HomeProposalError("CHANGED_SINCE_APPLY", `${itemLabel(moved)} 항목은 반영한 뒤에 다시 바뀌어 되돌릴 수 없습니다.`, 409);
  }

  const nextHome: HomeContent = { ...home };
  const sectionWrites: { id: string; before: HomeSectionKey | null; after: HomeSectionKey | null }[] = [];
  let homeChanged = false;
  const changed = targets.map((item) => {
    const now = currentValue(item, home, sections);
    const target = input.action === "apply" ? item.value : item.before;
    if (item.field === "section") {
      sectionWrites.push({ id: item.knowledgeId, before: (now as HomeSectionKey | null) ?? null, after: (target as HomeSectionKey | null) ?? null });
    } else {
      Object.assign(nextHome, { [item.field]: target });
      homeChanged = true;
    }
    if (input.action === "apply") return { ...item, ...stamp, state: "applied", before: now } as ProposalItem;
    const rest = { ...item, ...stamp, state: "pending" } as ProposalItem;
    delete rest.before;
    return rest;
  });

  const parsedHome = homeContentSchema.safeParse(nextHome);
  if (!parsedHome.success) throw new HomeProposalError("INVALID_INPUT", "홈에 넣을 수 없는 내용이 있습니다.");

  const saved = await claim(store, proposal, replace(changed));
  const done: typeof sectionWrites = [];
  try {
    for (const write of sectionWrites) {
      await store.saveSection(write.id, write.after);
      done.push(write);
    }
    if (homeChanged) await store.saveHome(parsedHome.data, userId);
  } catch (error) {
    for (const write of done) await store.saveSection(write.id, write.before).catch(() => undefined);
    await store.update(saved.id, saved.version, proposal.items).catch(() => null);
    throw error;
  }
  return saved;
}

async function claim(store: ProposalStore, proposal: HomeProposal, items: ProposalItem[]) {
  const saved = await store.update(proposal.id, proposal.version, items);
  if (!saved) throw new HomeProposalError("CONFLICT", "다른 곳에서 수정안이 바뀌었습니다. 새로 고친 뒤 다시 해 주세요.", 409);
  return saved;
}
