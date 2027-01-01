import { access } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { SETUP_SQL_DIR, SETUP_SQL_MISSING_MESSAGE, SETUP_SQL_RELATIVE_PATH, listSetupSqlFiles, readSetupSql } from "./init-sql";

const ROOT = process.cwd();

describe("설치용 초기화 SQL", () => {
  it("SQL 파일은 웹에 공개되는 public 폴더 밖에 둔다", () => {
    expect(SETUP_SQL_RELATIVE_PATH.startsWith("public/")).toBe(false);
    expect(SETUP_SQL_DIR.startsWith("public/")).toBe(false);
    expect(SETUP_SQL_RELATIVE_PATH).toBe("supabase/migrations/0001_clipwise_public_init.sql");
  });

  it("내부 온보딩 문서는 public에 없다", async () => {
    await expect(access(path.join(ROOT, "public/onboarding"))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("설치 화면이 읽을 SQL은 마이그레이션을 번호 순서대로 담는다", async () => {
    const files = await listSetupSqlFiles(ROOT);
    expect(files[0]).toBe(SETUP_SQL_RELATIVE_PATH);
    expect(files).toEqual([
      "supabase/migrations/0001_clipwise_public_init.sql",
      "supabase/migrations/0002_site_settings.sql",
      "supabase/migrations/0003_home.sql",
      "supabase/migrations/0004_members.sql",
      "supabase/migrations/0005_work_knowledge.sql",
      "supabase/migrations/0006_company_knowledge.sql",
      "supabase/migrations/0007_blog_publish_request.sql",
      "supabase/migrations/0008_home_proposals.sql",
      "supabase/migrations/0009_work_cards.sql",
      "supabase/migrations/0010_blog_publish_eligible.sql",
    ]);
    const sql = await readSetupSql(ROOT);
    expect(sql).not.toBe(SETUP_SQL_MISSING_MESSAGE);
    expect(sql).toContain("create table if not exists");
    expect(sql).toContain("blog_publish_eligible");
    expect(sql).toContain("cw_member_invites");
    expect(sql).toContain("knowledge_scope");
    expect(sql).toContain("cw_knowledge_share_requests");
    expect(sql).toContain("publish_to_blog");
    expect(sql.indexOf("0001_clipwise_public_init.sql")).toBeLessThan(sql.indexOf("0007_blog_publish_request.sql"));
  });

  it("파일이 없으면 한국어 안내 문장을 돌려준다", async () => {
    await expect(readSetupSql("/tmp/clipwise-public-missing-setup-sql")).resolves.toBe(SETUP_SQL_MISSING_MESSAGE);
  });
});
