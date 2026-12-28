import { isDevLoginEnabled } from "@/lib/auth/dev-login";
import { readInstallReadiness } from "@/lib/setup/install-readiness";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return <LoginForm devLoginEnabled={isDevLoginEnabled()} googleReady={readInstallReadiness().googleReady} />;
}
