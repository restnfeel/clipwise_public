import { NextRequest, NextResponse } from "next/server";
import { isApiAuthError, requireApiUserId } from "@/lib/auth/api-session";
import { createMcpAccessKey, hashMcpAccessKey } from "@/lib/mcp/mcp-access-key";
import { listOwnMcpConnections, revokeOwnMcpConnection } from "@/lib/mcp/mcp-connections";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET() {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  try {
    const connections = await listOwnMcpConnections(auth.userId);
    const keys = connections.filter((row) => row.kind === "key").map((row) => ({
      id: row.id,
      key_prefix: row.name.replace(/…$/, ""),
      created_at: row.createdAt,
      last_used_at: row.lastUsedAt,
      revoked_at: row.revokedAt,
    }));
    return NextResponse.json({
      keys,
      connections,
      mcpUrl: `${(process.env.MCP_PUBLIC_BASE_URL || "").replace(/\/$/, "")}/api/mcp`,
    });
  } catch {
    return NextResponse.json({ error: "에이전트 연결을 불러오지 못했습니다.", code: "STORAGE_ERROR" }, { status: 503 });
  }
}

export async function POST(_request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const issued = createMcpAccessKey();
  const { data, error } = await supabaseAdmin.from("cw_mcp_access_keys").insert({ user_id: auth.userId, key_hash: hashMcpAccessKey(issued.key), key_prefix: issued.prefix }).select("id,key_prefix,created_at").single();
  if (error || !data) return NextResponse.json({ error: "MCP 키를 발급하지 못했습니다.", code: "STORAGE_ERROR" }, { status: 503 });
  return NextResponse.json({ key: issued.key, accessKey: data }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiUserId();
  if (isApiAuthError(auth)) return auth.error;
  const id = new URL(request.url).searchParams.get("id");
  const kind = new URL(request.url).searchParams.get("kind") === "login" ? "login" : "key";
  if (!id) return NextResponse.json({ error: "끊을 연결이 필요합니다.", code: "INVALID_INPUT" }, { status: 400 });
  try {
    const revoked = await revokeOwnMcpConnection(auth.userId, kind, id);
    if (!revoked) return NextResponse.json({ error: "연결을 찾을 수 없습니다.", code: "NOT_FOUND" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "에이전트 연결을 끊지 못했습니다.", code: "STORAGE_ERROR" }, { status: 503 });
  }
}
