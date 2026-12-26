import { isDevLoginEnabled } from "@/lib/auth/dev-login";
import { LoginForm } from "./login-form";

// 카카오 설정은 서버가 요청을 받을 때 읽는다.
export const dynamic = "force-dynamic";

export default function LoginPage() {
  const kakaoEnabled = Boolean(process.env.KAKAO_CLIENT_ID?.trim() && process.env.KAKAO_CLIENT_SECRET?.trim());
  return <LoginForm kakaoEnabled={kakaoEnabled} devLoginEnabled={isDevLoginEnabled()} />;
}
