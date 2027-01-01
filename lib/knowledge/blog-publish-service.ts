import { BlogPublishError } from "./blog-publish-error";
import { isBlogPublic } from "./publish-progress";
import {
  blogPublishBlock,
  canMarkBlogPublish,
  isMarkedForBlogPublish,
  type BlogPublishCandidate,
} from "./blog-publish-rules";

export type BlogPublishItem = BlogPublishCandidate & {
  workspace_id: string;
  status: string;
  knowledge_scope?: string | null;
  updated_at?: string;
  archive?: { slugid?: string; status: string } | null;
};

export type BlogPublishStore = {
  roleOf: (userId: string) => Promise<string | null>;
  readItem: (userId: string, itemId: string) => Promise<BlogPublishItem | null>;
  setEligible: (item: BlogPublishItem, eligible: boolean) => Promise<BlogPublishItem>;
  listReadable: (userId: string) => Promise<BlogPublishItem[]>;
  publish: (userId: string, itemId: string, confirmed: boolean) => Promise<unknown>;
};

async function requireManager(store: BlogPublishStore, userId: string) {
  const role = await store.roleOf(userId);
  if (!canMarkBlogPublish(role)) throw new BlogPublishError("FORBIDDEN", "블로그 공개 가능 표시와 발행은 대표와 관리자만 합니다.", 403);
  return role;
}

export async function setBlogPublishEligible(userId: string, itemId: string, eligible: boolean, store: BlogPublishStore) {
  await requireManager(store, userId);
  const item = await store.readItem(userId, itemId);
  if (!item) throw new BlogPublishError("NOT_FOUND", "지식을 찾을 수 없습니다.", 404);
  if (eligible) {
    const blocked = blogPublishBlock(item);
    if (blocked) throw new BlogPublishError(blocked.code, blocked.message, 409);
  }
  return store.setEligible(item, eligible);
}

export async function listBlogPublishPending(userId: string, store: BlogPublishStore) {
  await requireManager(store, userId);
  const items = await store.listReadable(userId);
  return items
    .filter((item) => isMarkedForBlogPublish(item) && !isBlogPublic(item))
    .map((item) => {
      const blocked = blogPublishBlock(item);
      return {
        id: item.id,
        title: item.title || "",
        status: item.status,
        knowledgeScope: item.knowledge_scope || "personal",
        blocked: blocked?.code || null,
        reason: blocked?.message || null,
      };
    });
}

export async function publishMarkedKnowledgeToBlog(userId: string, itemId: string, confirmed: boolean, store: BlogPublishStore) {
  if (!confirmed) throw new BlogPublishError("CONFIRM_REQUIRED", "블로그 공개 전에 확인이 필요합니다.", 400);
  await requireManager(store, userId);
  const item = await store.readItem(userId, itemId);
  if (!item) throw new BlogPublishError("NOT_FOUND", "지식을 찾을 수 없습니다.", 404);
  if (!isMarkedForBlogPublish(item)) throw new BlogPublishError("NOT_MARKED", "블로그 공개 가능으로 표시한 지식만 발행합니다.", 409);
  const blocked = blogPublishBlock(item);
  if (blocked) throw new BlogPublishError(blocked.code, blocked.message, 409);
  return store.publish(userId, itemId, true);
}
