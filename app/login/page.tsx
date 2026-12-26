import { LoginForm } from "./login-form";

export default function LoginPage() {
  const kakaoEnabled = Boolean(process.env.KAKAO_CLIENT_ID?.trim() && process.env.KAKAO_CLIENT_SECRET?.trim());
  return <LoginForm kakaoEnabled={kakaoEnabled} />;
}
