'use client';

import React, { useRef, useEffect } from 'react';

interface CoachMessage {
  id: string;
  sender: 'coach' | 'player';
  text: string;
  timestamp: Date;
  type?: 'info' | 'good' | 'warning' | 'error' | 'brilliant';
}

interface CoachChatProps {
  messages: CoachMessage[];
  onAskHint: () => void;
  isCalculating: boolean;
}

export const CoachChat: React.FC<CoachChatProps> = ({ messages, onAskHint, isCalculating }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the bottom when new messages arrive
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="flex h-[320px] flex-col rounded-xl border border-neutral-800 bg-neutral-900/40 backdrop-blur-md shadow-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-800 bg-neutral-950/60 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🧠</span>
          <div>
            <h3 className="text-sm font-bold text-white leading-none">Grandmaster Coach</h3>
            <span className="text-[10px] text-amber-500 font-semibold uppercase tracking-wider">AI Assistant</span>
          </div>
        </div>
        {isCalculating && (
          <div className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500" style={{ animationDelay: '0ms' }} />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500" style={{ animationDelay: '150ms' }} />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-amber-500" style={{ animationDelay: '300ms' }} />
          </div>
        )}
      </div>

      {/* Messages Scroll Area */}
      <div
        ref={containerRef}
        className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin scrollbar-thumb-neutral-800"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-neutral-500 p-4">
            <span className="text-3xl mb-2">👋</span>
            <p className="text-xs max-w-[200px]">
              Hi! I&apos;m your Grandmaster Coach. Make a move or ask for a hint, and I will analyze the board state for you!
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isCoach = msg.sender === 'coach';

            // Custom styling for coach evaluations
            let bubbleStyle = 'bg-neutral-800 text-neutral-100 rounded-tl-none';
            let icon = '♟️';

            if (isCoach) {
              if (msg.type === 'brilliant') {
                bubbleStyle = 'bg-cyan-950/40 border border-cyan-800/40 text-cyan-200 rounded-tl-none';
                icon = '✨';
              } else if (msg.type === 'good') {
                bubbleStyle = 'bg-emerald-950/40 border border-emerald-800/40 text-emerald-200 rounded-tl-none';
                icon = '✅';
              } else if (msg.type === 'warning') {
                bubbleStyle = 'bg-yellow-950/40 border border-yellow-800/40 text-yellow-200 rounded-tl-none';
                icon = '⚠️';
              } else if (msg.type === 'error') {
                bubbleStyle = 'bg-red-950/40 border border-red-800/40 text-red-200 rounded-tl-none';
                icon = '❌';
              }
            } else {
              bubbleStyle = 'bg-amber-600 text-white rounded-tr-none self-end ml-auto';
              icon = '👤';
            }

            return (
              <div key={msg.id} className={`flex items-start gap-2 max-w-[85%] ${!isCoach && 'ml-auto'}`}>
                {isCoach && (
                  <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-950 text-xs">
                    {icon}
                  </div>
                )}
                <div className={`rounded-xl px-3 py-2 text-xs leading-relaxed shadow-sm ${bubbleStyle}`}>
                  <p>{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Action Footer */}
      <div className="border-t border-neutral-800 bg-neutral-950/40 px-4 py-3 flex gap-2">
        <button
          onClick={onAskHint}
          disabled={isCalculating}
          className="flex-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-neutral-800 disabled:text-neutral-600 disabled:cursor-not-allowed text-neutral-950 py-2 text-xs font-bold transition-all shadow-md active:scale-98"
        >
          Ask Coach for Hint
        </button>
      </div>
    </div>
  );
};
