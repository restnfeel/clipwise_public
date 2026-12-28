# Clipwise (공개 설치판)

내 서버와 내 Supabase에 직접 설치해서 쓰는 **마이홈 지식 관리 웹앱**입니다.
음성 기록 같은 원본을 모아 지식 카드로 정리하고, 원하는 글은 공개 아카이브로 게시하고, Claude 같은 AI 에이전트가 MCP로 내 지식을 읽고 쓸 수 있게 해 줍니다.

> 데이터는 설치한 사람의 DB에만 저장됩니다. 외부 서비스로 무언가를 보내는 동작은 사람이 승인했을 때만 실행됩니다.

## 무엇을 할 수 있나요?

### 로그인하지 않은 방문자

화면 위 메뉴는 **홈 · 블로그 · 로그인**입니다.

| 화면 | 보이는 것 |
|---|---|
| 홈 | 사이트 설정에서 저장하고 공개한 홍보 내용 |
| 블로그 | 지식 중 외부에 공개한 글 |

### 로그인한 구성원

| 묶음 | 메뉴 | 하는 일 |
|---|---|---|
| 내 업무 | 대시보드 | 최근 지식과 다음에 할 일을 봅니다 |
| 내 업무 | 지식함 | 업무 지식을 남기고, 내 업무 지식과 회사 지식을 검색합니다. 회사 지식 공유는 대표·관리자가 승인합니다 |
| 내 업무 | 블로그 | 외부에 공개한 글을 봅니다 |
| 내 업무 | 원본 모으기 | Tiro(음성 기록) 키를 등록하고 노트를 가져옵니다 |
| 내 업무 | MCP 토큰 관리 | 에이전트 연결을 만들고 목록을 보며 끊습니다 |
| 내 업무 | 내 정보 | 프로필 확인, 회원 탈퇴 |
| 관리 (대표·관리자) | 구성원 | 초대, 역할, 계정 중지를 관리합니다 |
| 관리 (대표·관리자) | 사이트 설정 | 대표가 이름·로고를 정하고, 대표와 관리자가 홈 화면을 편집합니다 |

홈 화면은 **저장**한 내용만 미리보기와 방문자 화면에 나옵니다. 공개하기 전에는 대표·관리자에게만 초안 미리보기가 보이고, 위쪽의 `← 사이트 설정으로`를 누르면 편집 화면으로 돌아갑니다.

- 로그인은 Google만 사용합니다. 처음 설치한 사람이 첫 대표가 됩니다.
- 이후에는 초대를 받은 사람만 들어오며, 역할은 대표·관리자·구성원입니다.
- 대표와 관리자는 구성원 화면에서 초대하고 계정을 중지할 수 있습니다. 역할 변경은 대표만 합니다.
- 각 구성원은 자기 개인 공간(workspace)의 데이터를 고칩니다. 대표와 관리자는 구성원의 업무 지식을 볼 수 있습니다. 중지된 계정은 웹과 에이전트 접근이 함께 막힙니다.

## 준비물

- Node.js 20.9 이상, Yarn
- [Supabase](https://supabase.com) 프로젝트 1개 (무료 플랜 가능)
- Google 로그인용 OAuth 클라이언트 ([Google Cloud Console](https://console.cloud.google.com/apis/credentials))
- 초대 메일용 [Resend](https://resend.com) 계정 (없으면 초대는 저장되지만 메일은 나가지 않습니다)

## 설치 방법

### 1. 코드 받기

```bash
git clone https://github.com/restnfeel/clipwise_public.git
cd clipwise_public
yarn install
```

### 2. 환경 변수 만들기

```bash
cp .env.example .env
```

`.env`를 열고 아래 **필수** 값을 채웁니다.

| 변수 | 넣을 값 |
|---|---|
| `NEXTAUTH_URL` | 앱 주소 (로컬은 `http://localhost:3000`) |
| `NEXTAUTH_SECRET` | `openssl rand -base64 32` 결과 |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API의 Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | 같은 화면의 service_role 키 (절대 공개 금지) |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` 결과 (한 번 정하면 바꾸지 마세요) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth 클라이언트 값 |
| `MCP_PUBLIC_BASE_URL` | AI 에이전트가 접속할 공개 주소 (보통 `NEXTAUTH_URL`과 같음) |

Google OAuth의 리디렉트 URI에는 `{NEXTAUTH_URL}/api/auth/callback/google`을 등록합니다.

### 3. 데이터베이스 만들기

Supabase 대시보드의 **SQL Editor**에서 `supabase/migrations/` 파일을 번호 순서대로 실행합니다.

앱을 먼저 켰다면 `/setup` 화면에서 이어 붙인 SQL을 복사할 수 있고, 테이블·Google·메일·첫 대표 준비 상태도 확인할 수 있습니다.

### 4. 실행

```bash
yarn dev          # 개발 모드
```

운영 서버에서는 빌드 후 실행합니다.

```bash
yarn build
yarn start
```

브라우저에서 `NEXTAUTH_URL` 주소로 접속해 Google로 로그인하면 끝입니다.

### 로컬 테스트 로그인 (개발 모드 전용)

`.env`에 `DEV_LOGIN=1`을 넣고 `yarn dev`로 실행하면 로그인 화면에 `테스트 계정으로 로그인` 버튼이 생깁니다. 이 버튼은 **대표 계정**으로 들어가며(대표가 이미 있어야 함), 운영 빌드에서는 항상 꺼집니다. 로컬 `.env`가 운영 DB를 가리키면 테스트 중 저장한 내용이 운영에 반영되니 주의하세요.

## 선택 기능

값을 넣으면 켜지고, 비워 두면 해당 기능만 숨겨집니다. 앱은 그대로 동작합니다.

| 변수 | 켜지는 기능 |
|---|---|
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | 초대 메일 발송. 비우면 초대만 저장하고 메일은 보내지 않음 |
| `OPENROUTER_API_KEY` (+ `OPENROUTER_MODEL`) | AI 자동 정리 (우선 사용) |
| `OPENAI_API_KEY` (+ `OPENAI_MODEL`, `OPENAI_BASE_URL`) | AI 자동 정리 (OpenAI 규격 호환 서버) |
| `NEXT_PUBLIC_APP_URL` | 공개 주소 (검색엔진용 주소, 사이트맵) |
| `NEXT_PUBLIC_BRAND_NAME`, `NEXT_PUBLIC_BRAND_LOGO_URL` | 화면에 보이는 이름과 로고 (이름을 비우면 Agent C 마이홈) |
| `NEXT_PUBLIC_OPERATOR_NAME`, `NEXT_PUBLIC_OPERATOR_CONTACT`, `NEXT_PUBLIC_POLICY_EFFECTIVE_DATE` | 약관·개인정보 안내에 보이는 운영자 이름, 연락처, 시행일 |
| `NEXT_PUBLIC_COMPANY_GUIDES_ORIGIN` | 설치 안내 문서를 가져올 주소 |
| `NEXT_PUBLIC_GOOGLE_ANALYTICS_ID` | Google Analytics |
| `ENCRYPTION_KEY_PREVIOUS` | 암호화 키를 바꿀 때 이전 키 |

## AI 에이전트(MCP) 연결하기

1. 앱에 로그인해 **MCP 토큰 관리** 메뉴에서 인증키를 발급합니다. 키는 발급 직후 한 번만 보이니 바로 복사해 두세요.
2. Claude 같은 MCP 클라이언트에서 커스텀 커넥터 주소로 `{MCP_PUBLIC_BASE_URL}/api/mcp`를 등록합니다.
3. 연결 중 인증 화면이 뜨면 1번에서 받은 인증키를 입력합니다.

연결되면 에이전트가 쓸 수 있는 도구는 다음과 같습니다.

| 도구 | 하는 일 |
|---|---|
| `tiro_context`, `tiro_search` | 내 Tiro 노트 조회·검색 |
| `knowledge_search` | 내 업무 지식과 회사 지식 검색 (내가 쓴 초안 포함) |
| `tiro_sync` | Tiro 원본 동기화 (`approved: true`일 때만) |
| `knowledge_apply` | 내 업무 지식에 초안 저장 (`approved: true`일 때만) |

AI 에이전트는 외부에서 접속하므로 `MCP_PUBLIC_BASE_URL`은 `localhost`가 아닌 실제 공개 주소여야 합니다.

## 개발자용 명령

```bash
yarn lint     # 코드 검사
yarn test     # 테스트
yarn build    # 프로덕션 빌드 (타입 검사 포함)
```

코드 구조와 작업 규칙은 [AGENTS.md](./AGENTS.md), 화면 의도는 [INTENT.md](./INTENT.md), 디자인은 [DESIGN.md](./DESIGN.md)를 참고하세요.

## 기술 스택

Next.js (App Router) · TypeScript · next-auth · Supabase Postgres · Tailwind CSS · MCP SDK · Vitest

## 라이선스

MIT
