import { describe, expect, it } from "vitest";
import { applyCompanyView, canApproveCompanyShare, canPublishOwnKnowledgeDirectly, SHARE_BLOG_CONFIRM, shareNeedsBlogConfirm, shareWouldPublishLeftoverBlog } from "./share-knowledge-rules";
import { knowledgeItemReadable } from "./work-knowledge";

describe("회사 지식 공유", () => {
  it("승인과 바로 올리기는 대표와 관리자만 한다", () => {
    expect(canApproveCompanyShare("staff")).toBe(false);
    expect(canApproveCompanyShare("admin")).toBe(true);
    expect(canPublishOwnKnowledgeDirectly("representative")).toBe(true);
    expect(canPublishOwnKnowledgeDirectly("staff")).toBe(false);
  });

  it("다른 직원은 승인 전 개인 지식을 읽지 못하고 회사 지식은 읽는다", () => {
    const staffAccess = { workspaceIds: ["own"], includeCompany: true };
    expect(knowledgeItemReadable({ workspace_id: "other", knowledge_scope: "personal" }, staffAccess)).toBe(false);
    expect(knowledgeItemReadable({ workspace_id: "other", knowledge_scope: "company" }, staffAccess)).toBe(true);
  });

  it("다시 승인 전에는 다른 구성원에게 이전 회사 지식 내용을 보여 준다", () => {
    const viewed = applyCompanyView({
      workspace_id: "other",
      knowledge_scope: "company",
      title: "고친 제목",
      body: "고친 내용",
      summary: "고친 요약",
      company_title: "승인된 제목",
      company_body: "승인된 내용",
      company_summary: "승인된 요약",
    }, { userId: "staff-b", canViewStaff: false, ownWorkspaceIds: ["own"] });
    expect(viewed).toMatchObject({ title: "승인된 제목", body: "승인된 내용", summary: "승인된 요약" });
  });

  it("예전 공개 표시가 남은 개인 지식은 확인 없이 회사에 공유하지 않는다", () => {
    expect(shareWouldPublishLeftoverBlog("personal", "published")).toBe(true);
    expect(shareNeedsBlogConfirm("personal", "published", false)).toBe(true);
    expect(shareNeedsBlogConfirm("personal", "published", true)).toBe(false);
    expect(shareNeedsBlogConfirm("company", "published", false)).toBe(false);
    expect(shareNeedsBlogConfirm("personal", "draft", false)).toBe(false);
    expect(SHARE_BLOG_CONFIRM).toBe("공유하면 블로그에도 바로 공개됩니다");
  });

  it("작성자와 대표는 승인 대기 중에도 고친 내용을 본다", () => {
    const own = applyCompanyView({
      workspace_id: "own",
      knowledge_scope: "company",
      title: "고친 제목",
      body: "고친 내용",
      company_title: "승인된 제목",
      company_body: "승인된 내용",
    }, { userId: "staff-a", canViewStaff: false, ownWorkspaceIds: ["own"] });
    expect(own).toMatchObject({ title: "고친 제목", body: "고친 내용" });
  });
});
