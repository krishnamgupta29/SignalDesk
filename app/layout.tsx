import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const ibmPlexSans = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
});

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
});

export const metadata: Metadata = {
  title: "SignalDesk — Evidence first. Uncertainty visible.",
  description:
    "Educational AI-assisted research desk for first-time Indian retail investors using frozen anonymised datasets and paper portfolios.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full dark`}
    >
      <body className="min-h-full bg-[#0B0E14] text-[#F3F4F6] font-sans antialiased selection:bg-[#60A5FA]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
