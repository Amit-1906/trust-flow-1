import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AuthProvider } from "@/components/auth/auth-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "TRUSTFLOW X | AI-Powered Project Reliability Intelligence",
  description:
    "Every Project Has a Breaking Point. We Find It Before You Do. Predictive intelligence and project recovery ecosystem.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full bg-[#080D18] text-[#F1F5FC] selection:bg-[#35D6F2]/20 selection:text-[#35D6F2]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
