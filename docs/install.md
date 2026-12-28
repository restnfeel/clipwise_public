# 처음 설치하는 분을 위한 안내

순서대로 따라 하면 됩니다. 막히면 터미널에서 `yarn setup:check` 를 실행하세요. 고칠 항목을 알려 줍니다.

AI 에이전트에게 설치를 맡기려면 [agent-install.md](./agent-install.md) 를 보여 주세요.

외부 서비스(Supabase, Resend, Google)의 화면 이름은 바뀔 수 있습니다. 이름이 다르면 각 서비스의 공식 안내를 함께 보세요.

## 전체 순서

1. 내 컴퓨터에 설치
2. 데이터베이스(Supabase) 연결
3. 서버에 올리고 도메인 연결
4. 초대 메일(Resend) 연결 (선택)
5. Google 로그인 연결
6. 첫 로그인

도메인 없이 먼저 써 보려면 3, 4단계를 건너뛰고 5단계로 가도 됩니다.

## 준비물

| 준비물 | 언제 필요한가 |
|---|---|
| 컴퓨터와 터미널 | 항상 |
| Node.js 20.9 이상 | 항상 |
| Supabase 계정 | 항상 |
| Google 계정 | 항상 |
| 계속 켜 둘 Node 서버와 도메인 | 다른 사람도 들어오게 할 때 |
| Resend 계정과 도메인 | 초대 메일을 보낼 때 |

## 1. 내 컴퓨터에 설치

1. [Node.js](https://nodejs.org) 에서 LTS 버전을 설치합니다.
2. 터미널을 엽니다. Mac은 `터미널`, Windows는 `PowerShell` 입니다.
3. 아래 명령을 한 줄씩 입력하고 Enter를 누릅니다.

```bash
npm install -g yarn
git clone https://github.com/restnfeel/clipwise_public.git
cd clipwise_public
yarn install
yarn setup:init
```

`git` 이 없으면 [GitHub 저장소](https://github.com/restnfeel/clipwise_public) 의 Code → Download ZIP 으로 받아 압축을 풀고, 그 폴더에서 `yarn install` 부터 실행합니다.

`yarn setup:init` 은 `.env` 설정 파일을 만들고 비밀값 두 개(`NEXTAUTH_SECRET`, `ENCRYPTION_KEY`)를 자동으로 채웁니다. 이미 적힌 값은 바꾸지 않습니다.

`.env` 는 이름이 점으로 시작해 숨겨져 있을 수 있습니다. Mac Finder에서는 `Command + Shift + .` 을 누르면 보입니다. 메모장 같은 글 편집기로 열고, `이름=값` 처럼 `=` 뒤에 값을 붙여 적습니다.

> `.env` 에는 비밀 키가 들어 있습니다. 다른 사람에게 보내거나 채팅에 붙여 넣지 마세요.

## 2. 데이터베이스(Supabase) 연결

1. [Supabase](https://supabase.com/dashboard) 에 가입하고 새 프로젝트를 만듭니다.
2. 프로젝트 위쪽의 **Connect** 에서 프로젝트 URL(`https://프로젝트ID.supabase.co`)을 복사해 `.env` 의 `NEXT_PUBLIC_SUPABASE_URL` 에 적습니다.
3. **Settings → API Keys** 에서 secret 키(`sb_secret_` 으로 시작)를 복사해 `SUPABASE_SERVICE_ROLE_KEY` 에 적습니다. 예전 `service_role` 키도 쓸 수 있습니다. `sb_publishable_` 이나 `anon` 키는 쓸 수 없습니다.
4. 저장한 뒤 앱을 켭니다.

```bash
yarn dev
```

5. 브라우저에서 `http://localhost:3000/setup` 을 엽니다.
6. **SQL 전체 복사** 를 누르고, Supabase 프로젝트의 **SQL Editor** 에 붙여 넣은 뒤 **Run** 을 누릅니다.
7. `/setup` 화면을 새로 고쳐 데이터베이스가 준비됐는지 확인합니다.

앱을 끄려면 터미널에서 `Ctrl + C` 를 누릅니다. `.env` 를 고친 뒤에는 앱을 껐다가 다시 켜세요.

## 3. 서버에 올리고 도메인 연결

`localhost` 는 내 컴퓨터에서만 열립니다. 다른 사람이 들어오려면 계속 켜 두는 서버가 필요합니다.

1. Node.js를 계속 실행할 수 있는 서버나 컨테이너 서비스를 준비합니다.
2. 서버의 환경 변수 설정에 `.env` 의 값을 같은 이름으로 넣습니다.
3. 서버 서비스의 도메인 연결 메뉴에서 내 도메인(예: `home.example.com`)을 추가합니다.
4. 도메인을 산 곳의 DNS 관리 화면에 서버 서비스가 알려 준 기록(A 또는 CNAME)을 그대로 넣습니다.
5. 서버 서비스에서 `https` 인증서가 준비됐는지 확인합니다. Google 로그인은 `https` 주소가 필요합니다.
6. 아래 세 값을 모두 같은 주소로 바꿉니다. 끝에 `/` 나 경로를 붙이지 않습니다.

```text
NEXTAUTH_URL=https://home.example.com
MCP_PUBLIC_BASE_URL=https://home.example.com
NEXT_PUBLIC_APP_URL=https://home.example.com
```

7. 운영 서버는 `yarn build` 로 빌드한 뒤 `yarn start` 로 켭니다. `NEXT_PUBLIC_` 으로 시작하는 값을 바꾸면 다시 빌드해야 반영됩니다.

운영 모드(`yarn start`)는 Google 로그인 값까지 모두 있어야 켜집니다. 5단계의 값을 먼저 넣은 뒤 켜고, `https://home.example.com` 이 열리는지 확인합니다.

## 4. 초대 메일(Resend) 연결 (선택)

메일이 없어도 구성원을 초대할 수 있습니다. 초대한 뒤 구성원 화면의 **로그인 주소 복사** 로 주소를 직접 알려 주면 됩니다.

1. [Resend](https://resend.com/domains) 에 가입하고 **Domains** 에서 도메인을 추가합니다. `mail.example.com` 같은 하위 도메인을 권합니다.
2. Resend가 보여 주는 DNS 기록을 도메인을 산 곳의 DNS 관리 화면에 하나도 빠짐없이 넣습니다.
3. Resend 화면에서 인증이 끝났는지 확인합니다. DNS 반영에는 시간이 걸릴 수 있습니다.
4. **API Keys** 에서 키를 만듭니다. 발송 권한(Sending access)이면 메일을 보낼 수 있습니다. 전체 권한(Full access)이면 앱의 설정 화면에서 도메인 인증 상태도 읽을 수 있습니다.
5. 값을 적습니다. 보내는 주소의 `@` 뒤는 인증한 도메인과 같아야 합니다.

```text
RESEND_API_KEY=re_로 시작하는 키
RESEND_FROM_EMAIL=noreply@mail.example.com
```

Gmail, 네이버 같은 개인 메일 주소는 보내는 주소로 쓸 수 없습니다.

로그인한 뒤 **사이트 설정 → 연결 상태** 에서 **발신 도메인 확인** 과 **시험 메일 보내기** 를 쓸 수 있습니다. 시험 메일은 로그인한 본인에게만 갑니다.

## 5. Google 로그인 연결

1. [Google Auth Platform](https://console.cloud.google.com/auth/clients) 에 들어가 프로젝트를 만듭니다.
2. 앱 정보(이름, 지원 이메일)를 등록합니다. 여러 사람이 쓸 사이트라면 대상(Audience)은 **External** 을 고릅니다. **Personal** 은 만든 사람만 쓸 수 있고 나중에 바꿀 수 없습니다.
3. **Clients → Create client** 에서 **Web application** 을 고릅니다.
4. **Authorized redirect URIs** 에 아래 주소를 넣습니다. `/setup` 화면이나 `yarn setup:check` 결과에서 복사할 수 있습니다.

```text
{NEXTAUTH_URL}/api/auth/callback/google
```

예: `http://localhost:3000/api/auth/callback/google`, `https://home.example.com/api/auth/callback/google`. 둘 다 넣어 두어도 됩니다.

5. **Create** 를 누르면 클라이언트 ID와 보안 비밀이 나옵니다. 보안 비밀은 이때 한 번만 보이니 바로 `.env` 에 적습니다.
   - 클라이언트 ID(`.apps.googleusercontent.com` 으로 끝남) → `GOOGLE_CLIENT_ID`
   - 보안 비밀 → `GOOGLE_CLIENT_SECRET`

## 6. 점검하고 첫 로그인

```bash
yarn setup:check
```

운영 서버용 설정을 점검할 때는 `yarn setup:check --production` 을 씁니다.

`[고칠 것]` 이 없으면 앱을 켜고 `http://localhost:3000/login` (또는 내 도메인의 `/login`)에서 Google로 로그인합니다.

> **처음 로그인한 사람이 대표가 됩니다.** 사이트 주소를 다른 사람에게 알리기 전에 먼저 로그인하세요.

## 자주 막히는 곳

| 증상 | 해결 |
|---|---|
| `yarn: command not found` | `npm install -g yarn` 을 실행하고 터미널을 다시 엽니다. |
| 데이터베이스에 연결하지 못했습니다 | Supabase 주소와 secret 키를 다시 확인하고, 프로젝트가 일시 중지되지 않았는지 봅니다. |
| 준비되지 않은 표가 있습니다 | `/setup` 의 SQL을 SQL Editor에서 실행합니다. |
| Google 화면에 `redirect_uri_mismatch` | Google에 등록한 리디렉션 주소와 `yarn setup:check` 가 보여 주는 주소를 똑같이 맞춥니다. |
| 로그인 뒤 `localhost` 로 돌아갑니다 | `NEXTAUTH_URL` 을 실제 도메인으로 바꾸고 서버를 다시 켭니다. |
| 값을 바꿨는데 그대로입니다 | 서버를 다시 켭니다. `NEXT_PUBLIC_` 값은 다시 빌드합니다. |
| 초대 메일이 가지 않습니다 | 사이트 설정 → 연결 상태에서 발신 도메인을 확인합니다. |
| 운영 서버가 켜지지 않습니다 | 로그에 나온 변수 이름을 채웁니다. |
