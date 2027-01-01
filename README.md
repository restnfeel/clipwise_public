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
| 관리 (대표·관리자) | 사이트 설정 | 대표가 이름·로고를 정하고, 대표와 관리자가 홈 화면을 편집하고 연결 상태를 봅니다 |

홈 화면은 **저장**한 내용만 미리보기와 방문자 화면에 나옵니다. 공개하기 전에는 대표·관리자에게만 초안 미리보기가 보이고, 위쪽의 `← 사이트 설정으로`를 누르면 편집 화면으로 돌아갑니다.

- 로그인은 Google만 사용합니다. 처음 설치한 사람이 첫 대표가 됩니다.
- 이후에는 초대를 받은 사람만 들어오며, 역할은 대표·관리자·구성원입니다.
- 대표와 관리자는 구성원 화면에서 초대하고 계정을 중지할 수 있습니다. 역할 변경은 대표만 합니다.
- 각 구성원은 자기 개인 공간(workspace)의 데이터를 고칩니다. 대표와 관리자는 구성원의 업무 지식을 볼 수 있습니다. 중지된 계정은 웹과 에이전트 접근이 함께 막힙니다.

## 준비물

- Node.js 20.9 이상, Yarn
- [Supabase](https://supabase.com) 프로젝트 1개
- Google 로그인용 OAuth 클라이언트 ([Google Auth Platform](https://console.cloud.google.com/auth/clients))
- 초대 메일용 [Resend](https://resend.com) 계정 (선택. 없으면 초대만 저장되고, 초대한 사람에게 로그인 주소를 직접 알려 줍니다)

## 설치 방법

처음이라면 화면 단위로 설명한 [설치 안내](./docs/install.md)를 따라 하세요. AI 에이전트에게 맡기려면 [AI 에이전트용 설치 안내](./docs/agent-install.md)를 보여 주세요.

### 1. 코드 받고 설정 파일 만들기

```bash
git clone https://github.com/restnfeel/clipwise_public.git
cd clipwise_public
yarn install
yarn setup:init
```

`yarn setup:init`은 `.env`를 만들고 비어 있는 비밀값을 자동으로 채웁니다. 이미 적힌 값은 바꾸지 않습니다.

### 2. 설정값 채우기

`.env`를 열고 아래 **필수** 값을 채웁니다.

| 변수 | 넣을 값 |
|---|---|
| `NEXTAUTH_URL` | 앱 주소 (로컬은 `http://localhost:3000`) |
| `MCP_PUBLIC_BASE_URL` | AI 에이전트가 접속할 공개 주소 (보통 `NEXTAUTH_URL`과 같음) |
| `NEXTAUTH_SECRET` | `yarn setup:init`이 채움 |
| `ENCRYPTION_KEY` | `yarn setup:init`이 채움 (한 번 정하면 바꾸지 마세요) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 프로젝트의 Connect에 보이는 프로젝트 URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Settings → API Keys의 secret 키(`sb_secret_`) 또는 예전 service_role 키 (절대 공개 금지) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google OAuth 클라이언트 값 |

Google OAuth의 리디렉트 URI에는 `{NEXTAUTH_URL}/api/auth/callback/google`을 등록합니다.

### 3. 데이터베이스 만들기

`yarn dev`로 앱을 켜고 `/setup` 화면을 엽니다. 화면의 SQL을 복사해 Supabase **SQL Editor**에서 실행합니다. 이 화면에서 빠진 설정값과 데이터베이스·Google·메일·첫 대표 준비 상태도 볼 수 있습니다.

### 4. 점검하고 실행

```bash
yarn setup:check  # 빠지거나 잘못된 설정값과 데이터베이스 연결 확인
yarn dev          # 개발 모드
```

운영 서버에서는 빌드 후 실행합니다. 필수 값이 하나라도 없으면 켜지지 않습니다.

```bash
yarn build
yarn start
```

브라우저에서 `NEXTAUTH_URL` 주소로 접속해 Google로 로그인하면 끝입니다. 처음 로그인한 사람이 대표가 되므로 주소를 알리기 전에 먼저 로그인하세요.

### 5. 도메인, 메일, Google 로그인

- [도메인 연결](./docs/install.md#3-서버에-올리고-도메인-연결)
- [초대 메일과 발신 도메인 인증](./docs/install.md#4-초대-메일resend-연결-선택)
- [Google 로그인 설정](./docs/install.md#5-google-로그인-연결)

로그인한 뒤 **사이트 설정 → 연결 상태**에서 설정값 상태를 볼 수 있습니다.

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
| `NEXT_PUBLIC_COMPANY_GUIDES_ORIGIN` | `/setup` 화면에 외부 설치 안내 링크를 보여 줄 때 쓰는 주소 |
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
| `home_context` | 현재 홈 내용과 블로그에 공개된 회사 지식 조회 (대표·관리자) |
| `home_propose` | 홈 수정안 저장 (`approved: true`일 때만, 대표·관리자). 반영은 사이트 설정 화면에서 사람이 합니다 |
| `home_request_take` | 업무카드 요청 가져오기 (`approved: true`일 때만, 대표·관리자) |
| `home_request_fail` | 가져온 업무카드 요청의 실패 이유 남기기 (`approved: true`일 때만, 대표·관리자) |
| `blog_publish_pending` | 블로그 공개 가능으로 표시됐지만 아직 공개되지 않은 지식 조회 (대표·관리자) |
| `blog_publish` | 표시된 지식만 블로그에 공개 (`confirmed: true`일 때만, 대표·관리자) |

버튼으로 내 PC의 AI에게 홈 수정안을 맡기려면 [업무카드 안내](./docs/work-cards.md)를 보세요.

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

[MIT](./LICENSE)
