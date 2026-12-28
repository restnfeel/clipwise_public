# AI 에이전트용 설치 안내

사용자가 이 저장소의 설치를 AI 에이전트에게 맡길 때 쓰는 문서입니다. 코드를 고치는 작업은 [AGENTS.md](../AGENTS.md) 를 따릅니다.

사용자는 에이전트에게 이렇게 말하면 됩니다.

> 이 폴더의 docs/agent-install.md 를 읽고 설치를 도와줘.

## 에이전트가 지킬 것

- 설치를 위해 소스 코드를 고치지 않습니다. 바꾸는 파일은 `.env` 뿐입니다.
- 비밀값을 대화, 로그, 명령 출력에 쓰지 않습니다. `cat .env` 나 `printenv` 를 실행하지 않습니다.
- 외부 서비스 키는 사용자가 직접 `.env` 에 붙여 넣게 합니다. 채팅으로 키를 달라고 하지 않습니다.
- 이미 있는 `.env` 값을 덮어쓰지 않습니다. 특히 `ENCRYPTION_KEY` 와 `NEXTAUTH_SECRET` 은 바꾸지 않습니다.
- 가입, 결제, 도메인 구매, DNS 변경, 메일 발송, 운영 서버 배포는 사용자가 확인한 뒤에만 합니다.
- 사용자가 개발자가 아닐 수 있습니다. 한 번에 한 단계씩 쉬운 말로 안내합니다.

## 진행 순서

자세한 화면 설명은 [install.md](./install.md) 에 있습니다.

1. `node -v` 로 Node.js 20.9 이상인지 확인합니다. Yarn이 없으면 `npm install -g yarn` 을 실행합니다.
2. `yarn install` 과 `yarn setup:init` 을 실행합니다.
3. 사용자에게 Supabase 프로젝트를 만들게 하고 `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` 를 직접 채우게 합니다.
4. `yarn dev` 로 앱을 켜고 `http://localhost:3000/setup` 을 열게 합니다. 표가 없으면 그 화면의 SQL을 Supabase SQL Editor에서 실행하게 합니다.
5. 공개 도메인을 쓸지 묻습니다. 쓴다면 서버 준비와 DNS 연결을 안내하고 `NEXTAUTH_URL`, `MCP_PUBLIC_BASE_URL`, `NEXT_PUBLIC_APP_URL` 을 같은 `https` 주소로 맞춥니다.
6. 초대 메일을 쓸지 묻습니다. 쓴다면 Resend 도메인 인증 후 `RESEND_API_KEY`, `RESEND_FROM_EMAIL` 을 채우게 합니다.
7. Google OAuth 클라이언트 생성을 안내합니다. 리디렉션 주소는 `yarn setup:check` 출력에서 가져옵니다.
8. `yarn setup:check` 를 실행해 `[고칠 것]` 이 없어질 때까지 돕습니다.
9. 앱을 다시 켜고 사용자가 직접 첫 Google 로그인을 하게 합니다. 첫 로그인 계정이 대표가 된다는 점을 미리 알립니다.

## 끝났다고 보고하기 전에

- `yarn setup:check` 가 종료 코드 0으로 끝났는지
- 사용자가 브라우저에서 실제로 로그인했는지
- `git status` 에 `.env` 가 보이지 않는지

확인하지 못한 단계는 확인하지 못했다고 알립니다.
