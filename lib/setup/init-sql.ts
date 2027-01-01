import { access, readFile } from "node:fs/promises";
import path from "node:path";

export const SETUP_SQL_RELATIVE_PATH = "supabase/migrations/0001_clipwise_public_init.sql";
export const SETUP_SQL_DIR = "supabase/migrations";

export const SETUP_SQL_FILES = [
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
] as const;

export const SETUP_SQL_MISSING_MESSAGE =
  "초기화 SQL 파일을 찾을 수 없습니다. 저장소의 supabase/migrations 폴더를 확인하세요.";

export async function listSetupSqlFiles(root = process.cwd()): Promise<string[]> {
  const found: string[] = [];
  for (const relative of SETUP_SQL_FILES) {
    try {
      await access(path.join(/*turbopackIgnore: true*/ root, relative));
      found.push(relative);
    } catch {
      // 아직 없는 번호는 건너뛴다.
    }
  }
  return found;
}

export async function readSetupSql(root = process.cwd()): Promise<string> {
  try {
    const files = await listSetupSqlFiles(root);
    if (!files.length) return SETUP_SQL_MISSING_MESSAGE;
    const parts = await Promise.all(files.map(async (relative) => {
      const sql = await readFile(path.join(/*turbopackIgnore: true*/ root, relative), "utf8");
      return `-- ${relative}\n${sql.trim()}\n`;
    }));
    return parts.join("\n");
  } catch {
    return SETUP_SQL_MISSING_MESSAGE;
  }
}
