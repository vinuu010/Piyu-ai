import { Heart, Mic, Sparkles } from 'lucide-react';
import type { AppScreen } from '../types';

interface ModeSwitcherProps {
  activeScreen: AppScreen;
  onSelectMode: (mode: 'assistant' | 'girlfriend' | 'voice') => void;
}

export function ModeSwitcher({ activeScreen, onSelectMode }: ModeSwitcherProps) {
  const current: 'assistant' | 'girlfriend' | 'voice' =
    activeScreen === 'girlfriend'
      ? 'girlfriend'
      : activeScreen === 'voice'
        ? 'voice'
        : 'assistant';

  const modes: Array<{
    id: 'assistant' | 'girlfriend' | 'voice';
    label: string;
    icon: typeof Sparkles;
  }> = [
    { id: 'assistant', label: 'Assistant Mode', icon: Sparkles },
    { id: 'girlfriend', label: 'Girlfriend Mode', icon: Heart },
    { id: 'voice', label: 'Voice Companion', icon: Mic },
  ];

  return (
    <div
      role="tablist"
      aria-label="Switch PIYU AI mode"
      className="mb-5 grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#151027]/90 border border-white/[0.08] max-w-xl mx-auto lg:mx-0"
    >
      {modes.map(({ id, label, icon: Icon }) => {
        const isActive = current === id;
        const activeStyle =
          id === 'girlfriend'
            ? 'piyu-romantic-gradient text-white shadow-md shadow-[#EC4899]/25'
            : 'zoya-glow-btn text-white';

        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectMode(id)}
            className={`min-h-[42px] px-2 sm:px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
              isActive
                ? activeStyle
                : 'text-[#A49AB8] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
