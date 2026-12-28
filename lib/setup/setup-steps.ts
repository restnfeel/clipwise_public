import type { EnvCheckGroup } from "./env-check.mjs";

export type SetupStep = {
  id: EnvCheckGroup;
  title: string;
  summary: string;
  steps: string[];
  link?: { href: string; label: string };
};

export const SETUP_STEPS: SetupStep[] = [
  {
    id: "database",
    title: "데이터베이스",
    summary: "자료를 저장할 Supabase 프로젝트를 연결합니다.",
    steps: [
      "Supabase에서 프로젝트를 만듭니다.",
      "Connect 버튼에 보이는 프로젝트 URL을 NEXT_PUBLIC_SUPABASE_URL 에 적습니다.",
      "Settings → API Keys 의 secret 키(sb_secret_ 으로 시작)를 SUPABASE_SERVICE_ROLE_KEY 에 적습니다.",
    ],
    link: { href: "https://supabase.com/dashboard", label: "Supabase 열기" },
  },
  {
    id: "secret",
    title: "비밀값",
    summary: "로그인과 저장 자료를 지키는 값입니다.",
    steps: ["yarn setup:init 을 실행하면 빈 칸만 자동으로 채워집니다.", "운영을 시작한 뒤에는 바꾸지 않습니다."],
  },
  {
    id: "site",
    title: "사이트 주소와 도메인",
    summary: "사람들이 들어올 주소를 정합니다.",
    steps: [
      "처음에는 http://localhost:3000 으로 내 컴퓨터에서 시험합니다.",
      "서버를 준비하고, 서버가 알려 준 DNS 기록을 도메인 관리 화면에 넣습니다.",
      "NEXTAUTH_URL, MCP_PUBLIC_BASE_URL, NEXT_PUBLIC_APP_URL 을 같은 https 주소로 바꾸고 다시 빌드합니다.",
    ],
  },
  {
    id: "mail",
    title: "초대 메일 (선택)",
    summary: "구성원을 초대할 때 메일을 보냅니다. 없어도 로그인 주소를 직접 알려 줄 수 있습니다.",
    steps: [
      "Resend의 Domains에서 메일용 도메인(예: mail.example.com)을 추가합니다.",
      "Resend가 보여 주는 DNS 기록을 도메인 관리 화면에 그대로 넣고 인증이 끝날 때까지 기다립니다.",
      "API Keys에서 키를 만들어 RESEND_API_KEY 에, 인증한 도메인의 주소를 RESEND_FROM_EMAIL 에 적습니다.",
    ],
    link: { href: "https://resend.com/domains", label: "Resend Domains 열기" },
  },
  {
    id: "google",
    title: "Google 로그인",
    summary: "Google 계정으로 들어올 수 있게 연결합니다.",
    steps: [
      "Google Auth Platform에서 프로젝트를 만들고 앱 정보를 등록합니다. 여러 사람이 쓰면 대상은 External 로 고릅니다.",
      "Clients에서 Create client 를 누르고 Web application 을 고릅니다.",
      "Authorized redirect URIs 에 아래 주소를 그대로 넣습니다.",
      "클라이언트 ID와 보안 비밀을 GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET 에 적습니다. 보안 비밀은 만들 때 한 번만 보입니다.",
    ],
    link: { href: "https://console.cloud.google.com/auth/clients", label: "Google Auth Platform 열기" },
  },
];
