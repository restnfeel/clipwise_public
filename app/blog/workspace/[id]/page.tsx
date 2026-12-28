import { redirect } from "next/navigation";

/** 예전 워크스페이스 주소는 블로그로 보낸다. */
export default function WorkspaceArchivePage() {
  redirect("/blog");
}
