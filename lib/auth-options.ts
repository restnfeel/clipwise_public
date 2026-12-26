import { type NextAuthOptions } from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { GOOGLE_LOGIN_ENABLED } from "@/lib/auth-features";
import { isDevLoginEnabled } from "@/lib/auth/dev-login";
import { completeMemberLogin } from "@/lib/members/login-service";
import { databaseSetupRedirectUrl, getDatabaseSetupStatus } from "@/lib/setup/database-status";

export const authOptions: NextAuthOptions = {
  providers: [
    ...(GOOGLE_LOGIN_ENABLED ? [GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID || "", clientSecret: process.env.GOOGLE_CLIENT_SECRET || "", authorization: { params: { scope: "openid email profile" } } })] : []),
    ...(isDevLoginEnabled() ? [CredentialsProvider({ id: "dev", name: "테스트 계정", credentials: {}, authorize: async () => (isDevLoginEnabled() ? { id: "dev-test", email: "dev-test@example.com", name: "테스트 계정" } : null) })] : []),
  ],
  callbacks: {
    async signIn({ user, account }) {
      const setup = await getDatabaseSetupStatus().catch(() => ({ ready: false, missing: [], unavailable: true }));
      if (setup.missing.length > 0) return databaseSetupRedirectUrl();
      const provider = account?.provider === "dev" ? "dev" : account?.provider;
      return completeMemberLogin({ provider, providerId: user.id, user });
    },
    async jwt({ token, user, account }) {
      const provider = account?.provider === "dev" ? "google" : account?.provider;
      if (user && provider === "google") { token.provider = "google"; token.providerId = user.id; }
      return token;
    },
    async session({ session, token }) {
      if (session.user) session.user.id = String(token.providerId || token.sub || "");
      session.provider = token.provider === "google" ? "google" : undefined;
      return session;
    },
    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (url.startsWith(baseUrl)) return url;
      return `${baseUrl}/dashboard`;
    },
  },
  pages: { signIn: "/login", error: "/login" },
  session: { strategy: "jwt" },
};
