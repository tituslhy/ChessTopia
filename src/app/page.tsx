'use client';

import React from 'react';

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center bg-zinc-950 font-sans min-h-screen text-neutral-100 p-4 md:p-8 select-none">
      {/* Background radial glow effect */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.05),transparent_60%)] pointer-events-none" />

      {/* Main Glassmorphic Panel Container */}
      <main className="relative z-10 flex flex-col items-center justify-between w-full max-w-4xl py-12 px-6 sm:px-12 border border-neutral-900 rounded-3xl bg-neutral-900/20 backdrop-blur-xl shadow-2xl overflow-hidden">
        {/* Decorative ambient border accent */}
        <div className="absolute top-0 left-1/4 right-1/4 h-px bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />

        {/* Hero Section */}
        <div className="flex flex-col items-center gap-4 text-center mt-6">
          <div className="flex items-center gap-3">
            <span className="text-5xl animate-bounce">👑</span>
            <h1 className="text-4xl sm:text-5xl font-black tracking-tight bg-gradient-to-r from-white via-amber-200 to-amber-500 bg-clip-text text-transparent">
              ChessTopia
            </h1>
          </div>
          <p className="max-w-md text-sm sm:text-base leading-relaxed text-neutral-400 mt-2">
            Welcome to the ultimate modern interactive chess arena. Play against Stockfish, analyze positions with the Grandmaster Coach, solve tactical puzzles, or randomize setups with Fischer Random Chess960.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full mt-12 mb-6">
          {/* Classic Mode Card */}
          <a
            href="/play"
            className="group relative flex flex-col justify-between p-6 rounded-2xl border border-neutral-800 bg-neutral-900/40 hover:border-amber-500/50 hover:bg-amber-500/[0.02] transition-all duration-300 shadow-lg hover:shadow-amber-500/5"
          >
            <div>
              <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-neutral-800 text-xl mb-4 group-hover:scale-105 transition-transform duration-200">
                🤖
              </div>
              <h3 className="text-base font-bold text-white mb-2">Classic Match</h3>
              <p className="text-xs text-neutral-500 leading-normal">
                Face off against Stockfish in the browser. Choose your difficulty level from 0 to 20, customize clocks, and receive AI analysis.
              </p>
            </div>
            <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider mt-6 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Launch Match →
            </span>
          </a>

          {/* Chess960 Card */}
          <a
            href="/chess960"
            className="group relative flex flex-col justify-between p-6 rounded-2xl border border-neutral-800 bg-neutral-900/40 hover:border-amber-500/50 hover:bg-amber-500/[0.02] transition-all duration-300 shadow-lg hover:shadow-amber-500/5"
          >
            <div>
              <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-neutral-800 text-xl mb-4 group-hover:scale-105 transition-transform duration-200">
                🎲
              </div>
              <h3 className="text-base font-bold text-white mb-2">Fischer Random</h3>
              <p className="text-xs text-neutral-500 leading-normal">
                Test your raw tactical instincts with Chess960. Starting positions are randomized while preserving standard castling safety laws.
              </p>
            </div>
            <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider mt-6 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Roll Starting Row →
            </span>
          </a>

          {/* Puzzle Trainer Card */}
          <a
            href="/puzzles"
            className="group relative flex flex-col justify-between p-6 rounded-2xl border border-neutral-800 bg-neutral-900/40 hover:border-amber-500/50 hover:bg-amber-500/[0.02] transition-all duration-300 shadow-lg hover:shadow-amber-500/5"
          >
            <div>
              <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-neutral-800 text-xl mb-4 group-hover:scale-105 transition-transform duration-200">
                🧩
              </div>
              <h3 className="text-base font-bold text-white mb-2">Puzzle Trainer</h3>
              <p className="text-xs text-neutral-500 leading-normal">
                Hone your pattern recognition. Play forcing moves to solve tactical scenarios with active step-by-step verification.
              </p>
            </div>
            <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider mt-6 inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
              Start Training →
            </span>
          </a>
        </div>

        {/* Footer info */}
        <div className="mt-8 text-[10px] text-neutral-600 font-medium uppercase tracking-widest text-center">
          Next.js App Router • Stockfish.js • React 19
        </div>
      </main>
    </div>
  );
}
