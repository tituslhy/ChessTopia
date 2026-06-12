import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ChessTopia — Play, Analyze & Train",
  description:
    "ChessTopia is a feature-rich, modern chess platform. Play against Stockfish, analyze your games with an AI coach, solve tactical puzzles, or challenge yourself with Chess960 (Fischer Random).",
  keywords: ["chess", "stockfish", "chess960", "puzzles", "chess trainer"],
  openGraph: {
    title: "ChessTopia — Play, Analyze & Train",
    description:
      "Modern interactive chess powered by Stockfish and React 19.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-neutral-100">
        {children}
      </body>
    </html>
  );
}
