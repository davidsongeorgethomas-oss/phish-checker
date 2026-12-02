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
  // Absolute base for the social preview image URL (override with NEXT_PUBLIC_SITE_URL if the domain changes).
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://phishchecker.org"),
  title: "Phish Checker: free phishing email checker | Is this email a scam?",
  description: DESCRIPTION,
  // Tell search engines phishchecker.org is the real address (not the .vercel.app copy).
  alternates: { canonical: "/" },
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
