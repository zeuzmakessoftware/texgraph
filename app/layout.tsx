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

export const metadata: Metadata = {
  title: "TexGraph",
  description: "Graph math expressions and export LaTeX TikZ code.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <header className="sticky top-0 z-10 border-b border-foreground/10 bg-background/80 backdrop-blur">
          <div className="max-w-7xl mx-auto px-4 py-2 flex items-center justify-between">
            <div className="text-lg font-light tracking-tighter">TexGraph</div>
            <div className="text-xs opacity-70">by Joseph Karam</div>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
