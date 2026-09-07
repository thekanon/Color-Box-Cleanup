import type { Metadata, Viewport } from "next";
import { Geist_Mono, Noto_Sans_KR } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import "./seed-tokens.css";

const bodyFont = Noto_Sans_KR({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body",
});

const monoFont = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: {
    default: "Color Box Cleanup",
    template: "%s · Color Box Cleanup",
  },
  description:
    "같은 색 블록 세 개를 세로로 맞춰 정리하는 빠른 템포의 컬러 퍼즐 게임",
  applicationName: "Color Box Cleanup",
  category: "game",
  keywords: ["퍼즐 게임", "컬러 매칭", "브라우저 게임", "Color Box Cleanup"],
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
  },
  openGraph: {
    title: "Color Box Cleanup",
    description: "세로로 같은 색 블록 세 개를 맞춰 정리해 보세요.",
    locale: "ko_KR",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Color Box Cleanup",
    description: "세로로 같은 색 블록 세 개를 맞춰 정리해 보세요.",
  },
};

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#0d141f",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ko"
      data-scroll-behavior="smooth"
      data-seed-color-mode="dark-only"
      className={`${bodyFont.variable} ${monoFont.variable}`}
    >
      <body>
        {children}
        <Script
          src="https://buttr.dev/butter.js"
          data-site-id="uqvvwxsqdk"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
