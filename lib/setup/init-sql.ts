import { readFile } from "node:fs/promises";
import path from "node:path";

export const SETUP_SQL_RELATIVE_PATH = "supabase/migrations/0001_clipwise_public_init.sql";

export const SETUP_SQL_MISSING_MESSAGE =
  "초기화 SQL 파일을 찾을 수 없습니다. 저장소의 supabase/migrations/0001_clipwise_public_init.sql 파일을 확인하세요.";

export async function readSetupSql(root = process.cwd()): Promise<string> {
  try {
    return await readFile(path.join(root, SETUP_SQL_RELATIVE_PATH), "utf8");
  } catch {
    return SETUP_SQL_MISSING_MESSAGE;
  }
}
