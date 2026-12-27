import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabaseAdmin: {} }));

import { groupLoginSessions } from "./mcp-connections";

const now = Date.parse("2026-12-28T00:00:00Z");
const row = (id: string, client: string, created: string, expires: string, revoked: string | null = null) => ({
  id, client_id: client, created_at: created, last_used_at: created, revoked_at: revoked, refresh_expires_at: expires,
});
const names = new Map([["a", "Claude"], ["b", "Claude"], ["c", "OpenBot"]]);

describe("groupLoginSessions", () => {
  it("같은 앱의 로그인 기록을 한 줄로 묶는다", () => {
    const result = groupLoginSessions([
      row("new", "a", "2026-11-18", "2027-01-26"),
      row("old", "b", "2026-10-07", "2026-11-08"),
    ], names, now);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: "new", name: "Claude", createdAt: "2026-11-18", revokedAt: null, expired: false });
  });

  it("살아 있는 로그인이 없으면 만료 또는 끊김으로 표시한다", () => {
    expect(groupLoginSessions([row("x", "c", "2026-10-07", "2026-11-08")], names, now)[0]).toMatchObject({ expired: true, revokedAt: null });
    expect(groupLoginSessions([row("y", "c", "2026-12-01", "2027-01-01", "2026-12-02")], names, now)[0]).toMatchObject({ expired: false, revokedAt: "2026-12-02" });
  });
});
