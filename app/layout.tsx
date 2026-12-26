import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { getSiteBrand } from "@/lib/branding/site-settings";

const googleAnalyticsId = process.env.NEXT_PUBLIC_GOOGLE_ANALYTICS_ID?.trim();
export async function generateMetadata(): Promise<Metadata> {
  const siteBrand = await getSiteBrand();
  const icon = siteBrand.logoUrl || "/favicon.ico";
  return {
    title: siteBrand.seoTitle,
    description: siteBrand.seoDescription,
    icons: { icon, shortcut: icon, apple: icon },
  };
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const siteBrand = await getSiteBrand();
  return (
    // 모바일 브라우저(iOS Chrome 등)가 <html>에 속성을 끼워 넣어도 경고하지 않는다.
    <html lang="ko" suppressHydrationWarning>
      <body className="font-sans bg-white text-[#222222]">
        <Providers brand={siteBrand}>{children}</Providers>
        {googleAnalyticsId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(googleAnalyticsId)}`}
              strategy="afterInteractive"
            />
            <Script id="google-analytics" strategy="afterInteractive">
              {`window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', ${JSON.stringify(googleAnalyticsId)});`}
            </Script>
          </>
        ) : null}
      </body>
    </html>
  );
}
