/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {},
  // 테일넷 주소로 개발 화면을 볼 때 필요
  allowedDevOrigins: ["**.ts.net"],
  agentRules: false,
};

module.exports = nextConfig;
