// 로컬 개발 서버에서 DEV_LOGIN=1 일 때만 켜지는 테스트 로그인. 운영 빌드에서는 항상 꺼진다.
export function isDevLoginEnabled() {
  return process.env.NODE_ENV === "development" && process.env.DEV_LOGIN === "1";
}
