import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const DESCRIPTION = "Paste a suspicious email and get a risk score, plain-English red flags, and a safe preview of where its links go.";

export const metadata: Metadata = {
  // Absolute base for the social preview image URL (override with NEXT_PUBLIC_SITE_URL if a custom domain is added).
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://phish-checker.vercel.app"),
  title: "Phish Checker: is this email a scam?",
  description: DESCRIPTION,
  openGraph: {
    title: "Phish Checker: is this email a scam?",
    description: DESCRIPTION,
    siteName: "Phish Checker",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Phish Checker: is this email a scam?",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
