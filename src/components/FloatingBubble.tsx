import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Pause,
  Play,
  Send,
  Square,
  X,
} from 'lucide-react';
import type { LiveSessionState } from '../types';

interface FloatingBubbleProps {
  visible: boolean;
  liveState: LiveSessionState;
  muted: boolean;
  paused: boolean;
  sendingText: boolean;
  lastZoyaText: string;
  onSendMessage: (text: string) => Promise<void>;
  onStartVoice: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onStopVoice: () => void;
  onOpenVoiceMode: () => void;
  onOpenChat: () => void;
  onDisableBubble: () => void;
}

const BUBBLE_POS_KEY = 'zoya_floating_bubble_pos';
const BUBBLE_SIZE = 58;

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

export function FloatingBubble({
  visible,
  liveState,
  muted,
  paused,
  sendingText,
  lastZoyaText,
  onSendMessage,
  onStartVoice,
  onTogglePause,
  onToggleMute,
  onStopVoice,
  onOpenVoiceMode,
  onOpenChat,
  onDisableBubble,
}: FloatingBubbleProps) {
  const [expanded, setExpanded] = useState(false);
  const [inputText, setInputText] = useState('');
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 20, y: 20 };
    try {
      const saved = window.localStorage.getItem(BUBBLE_POS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return {
            x: clamp(parsed.x, 12, window.innerWidth - BUBBLE_SIZE - 12),
            y: clamp(parsed.y, 70, window.innerHeight - BUBBLE_SIZE - 88),
          };
        }
      }
    } catch {
      // Ignore
    }
    return {
      x: Math.max(12, window.innerWidth - BUBBLE_SIZE - 18),
      y: Math.max(76, window.innerHeight - BUBBLE_SIZE - 104),
    };
  });

  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    dragging: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    const onResize = () => {
      setPos((prev) => ({
        x: clamp(prev.x, 12, window.innerWidth - BUBBLE_SIZE - 12),
        y: clamp(prev.y, 70, window.innerHeight - BUBBLE_SIZE - 88),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!visible) return null;

  const isLiveActive =
    liveState === 'connecting' ||
    liveState === 'listening' ||
    liveState === 'thinking' ||
    liveState === 'speaking';

  const statusLabel = paused
    ? 'Voice paused'
    : liveState === 'listening'
      ? muted
        ? 'Mic muted'
        : 'Listening…'
      : liveState === 'speaking'
        ? 'Speaking…'
        : liveState === 'thinking'
          ? 'Thinking…'
          : liveState === 'connecting'
            ? 'Connecting…'
            : 'Ready to chat';

  function handlePointerDown(e: React.PointerEvent<HTMLButtonElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) {
      dragRef.current.moved = true;
    }
    const nextX = clamp(
      dragRef.current.origX + dx,
      12,
      window.innerWidth - BUBBLE_SIZE - 12
    );
    const nextY = clamp(
      dragRef.current.origY + dy,
      70,
      window.innerHeight - BUBBLE_SIZE - 88
    );
    setPos({ x: nextX, y: nextY });
  }

  function handlePointerUp() {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    if (dragRef.current.moved) {
      try {
        window.localStorage.setItem(BUBBLE_POS_KEY, JSON.stringify(pos));
      } catch {
        // Ignore
      }
    } else {
      setExpanded((open) => !open);
    }
  }

  async function handleQuickSend(e: React.FormEvent) {
    e.preventDefault();
    const text = inputText.trim();
    if (!text || sendingText) return;
    setInputText('');
    await onSendMessage(text);
  }

  return (
    <>
      {/* Compact Floating Assistant Panel */}
      {expanded && (
        <div
          className="fixed z-50 w-[calc(100vw-1.5rem)] max-w-[320px] rounded-3xl bg-[#151027]/95 backdrop-blur-xl border border-[#A855F7]/35 shadow-[0_20px_50px_rgba(9,7,20,0.75)] overflow-hidden animate-zoya-fade"
          style={{
            right: '12px',
            bottom: '92px',
          }}
          role="dialog"
          aria-label="Piyu floating quick assistant"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between gap-2 bg-[#1D1730]/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full overflow-hidden border border-[#A855F7]/50 shrink-0">
                <img
                  src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
                  alt="Piyu"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_35%]"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">Piyu 💜</p>
                <p className="text-[10px] text-[#C084FC] truncate">{statusLabel}</p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  onOpenChat();
                }}
                aria-label="Open full chat"
                title="Open full chat"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                aria-label="Minimize bubble panel"
                title="Minimize"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Latest Reply Preview */}
          <div className="px-4 py-3 text-xs text-white/90 bg-[#090714]/55 max-h-28 overflow-y-auto leading-relaxed">
            {sendingText ? (
              <span className="text-[#C084FC]">Piyu is replying…</span>
            ) : lastZoyaText ? (
              <p className="whitespace-pre-wrap break-words">{lastZoyaText}</p>
            ) : (
              <p className="text-[#A49AB8]">
                Heyyy! ❤️ Yahan se jaldi message karo ya voice start karo.
              </p>
            )}
          </div>

          {/* Voice Shortcut Controls */}
          <div className="px-3 py-2.5 border-t border-white/[0.08] flex items-center gap-1.5">
            {!isLiveActive ? (
              <button
                type="button"
                onClick={onStartVoice}
                className="flex-1 min-h-[36px] px-3 rounded-xl zoya-glow-btn text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Mic className="w-3.5 h-3.5" />
                Start Voice
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="flex-1 min-h-[36px] px-2.5 rounded-xl bg-[#1D1730] border border-white/15 text-white text-[11px] font-semibold inline-flex items-center justify-center gap-1"
                >
                  {paused ? (
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-[#C084FC]" />
                  )}
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={muted ? 'Unmute' : 'Mute'}
                  className="min-w-[36px] min-h-[36px] rounded-xl bg-[#1D1730] border border-white/15 text-white flex items-center justify-center"
                >
                  {muted ? (
                    <MicOff className="w-3.5 h-3.5 text-rose-300" />
                  ) : (
                    <Mic className="w-3.5 h-3.5 text-[#C084FC]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onStopVoice}
                  aria-label="Stop voice"
                  className="min-w-[36px] min-h-[36px] rounded-xl bg-rose-600/90 text-white flex items-center justify-center"
                >
                  <Square className="w-3 h-3 fill-current" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                onOpenVoiceMode();
              }}
              className="min-h-[36px] px-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-[11px] text-[#E9D5FF] whitespace-nowrap"
            >
              Voice UI
            </button>
          </div>

          {/* Quick Chat Input */}
          <form
            onSubmit={handleQuickSend}
            className="p-2.5 border-t border-white/[0.08] flex items-center gap-1.5 bg-[#151027]"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Quick message…"
              className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white placeholder:text-[#A49AB8]/70 focus:outline-none focus:border-[#A855F7]/60"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || sendingText}
              aria-label="Send quick message"
              className="w-9 h-9 rounded-xl zoya-gradient text-white flex items-center justify-center disabled:opacity-40 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              onDisableBubble();
            }}
            className="w-full py-1.5 text-[10px] text-[#A49AB8] hover:text-white bg-[#090714]/80 border-t border-white/[0.06]"
          >
            Hide bubble (re-enable anytime in Settings)
          </button>
        </div>
      )}

      {/* Draggable Circular Floating Avatar Bubble */}
      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        aria-label="Piyu floating assistant bubble"
        title="Tap to chat with Piyu · Drag to move"
        className={`fixed z-50 w-[58px] h-[58px] rounded-full overflow-hidden border-2 select-none touch-none transition-shadow ${
          isLiveActive && !paused
            ? 'border-[#E9D5FF] shadow-[0_0_26px_rgba(168,85,247,0.85)]'
            : 'border-[#A855F7]/75 shadow-[0_0_18px_rgba(168,85,247,0.55)] animate-zoya-float'
        }`}
        style={{
          left: `${pos.x}px`,
          top: `${pos.y}px`,
        }}
      >
        <img
          src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
          alt="Piyu bubble"
          draggable={false}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_35%] pointer-events-none"
        />
        <span
          className={`absolute bottom-1 right-1 w-3 h-3 rounded-full border-2 border-[#090714] ${
            isLiveActive && !paused
              ? 'bg-[#C084FC] animate-pulse'
              : paused
                ? 'bg-amber-400'
                : 'bg-emerald-400'
          }`}
        />
      </button>
    </>
  );
}
