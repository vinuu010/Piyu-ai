import type { LiveSessionState } from '../types';

interface ZoyaOrbProps {
  state: LiveSessionState;
  scale?: number;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
  ariaLabel?: string;
}

export function ZoyaOrb({
  state,
  scale = 1,
  size = 'md',
  onClick,
  ariaLabel = 'Talk to Piyu',
}: ZoyaOrbProps) {
  const isListening = state === 'listening';
  const isSpeaking = state === 'speaking';
  const isThinking = state === 'thinking' || state === 'connecting';
  const isActive = isListening || isSpeaking || isThinking;

  const boxSize =
    size === 'lg'
      ? 'w-64 h-64 sm:w-72 sm:h-72'
      : size === 'sm'
        ? 'w-32 h-32'
        : 'w-48 h-48 sm:w-56 sm:h-56';

  const coreSize =
    size === 'lg'
      ? 'w-48 h-48 sm:w-56 sm:h-56'
      : size === 'sm'
        ? 'w-24 h-24'
        : 'w-36 h-36 sm:w-44 sm:h-44';

  const ringColor = isSpeaking
    ? 'border-[#C084FC]/55'
    : isThinking
      ? 'border-[#A855F7]/45'
      : 'border-[#A855F7]/35';

  return (
    <div className={`relative flex items-center justify-center ${boxSize} select-none`}>
      {/* Soft ambient backdrop halo */}
      <div
        className="absolute inset-4 rounded-full blur-2xl pointer-events-none transition-opacity duration-300"
        style={{
          background:
            isSpeaking
              ? 'radial-gradient(circle, rgba(192,132,252,0.48) 0%, rgba(109,40,217,0.18) 60%, transparent 80%)'
              : 'radial-gradient(circle, rgba(168,85,247,0.38) 0%, rgba(109,40,217,0.14) 60%, transparent 80%)',
          opacity: isActive ? 1 : 0.65,
        }}
      />

      {/* Animated sound wave rings */}
      {isActive && (
        <>
          <div
            className={`absolute inset-2 rounded-full border ${ringColor} animate-zoya-ring pointer-events-none`}
          />
          <div
            className={`absolute inset-2 rounded-full border ${ringColor} animate-zoya-ring pointer-events-none`}
            style={{ animationDelay: '0.8s' }}
          />
        </>
      )}

      {/* Static subtle outer ring */}
      <div
        className="absolute inset-5 rounded-full border border-white/10 pointer-events-none transition-transform duration-150"
        style={{ transform: `scale(${isActive ? scale * 1.04 : 1})` }}
      />

      {/* Core glass orb */}
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={`relative ${coreSize} rounded-full overflow-hidden border border-[#C084FC]/35 bg-[#090714] zoya-orb-glow focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A855F7] transition-transform duration-150 active:scale-95 ${
          !isActive ? 'animate-zoya-float' : ''
        }`}
        style={{ transform: `scale(${scale})` }}
      >
        <img
          src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
          alt="Piyu AI avatar"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-[50%_35%]"
        />
        <div
          className="absolute inset-0 pointer-events-none transition-opacity duration-300"
          style={{
            background:
              isThinking
                ? 'radial-gradient(circle, rgba(255,255,255,0.14) 0%, transparent 65%)'
                : isSpeaking
                  ? 'radial-gradient(circle, rgba(192,132,252,0.22) 0%, transparent 70%)'
                  : 'none',
          }}
        />
      </button>
    </div>
  );
}

interface AudioWaveformProps {
  active: boolean;
  mode: LiveSessionState;
  bars?: number;
}

export function AudioWaveform({ active, mode, bars = 14 }: AudioWaveformProps) {
  return (
    <div
      className="flex items-center justify-center gap-1 h-8"
      aria-hidden="true"
    >
      {Array.from({ length: bars }).map((_, i) => {
        const delay = `${(i % 7) * 0.11}s`;
        const heightClass =
          i % 3 === 0 ? 'h-7' : i % 2 === 0 ? 'h-5' : 'h-3.5';
        const colorClass =
          mode === 'speaking'
            ? 'bg-gradient-to-t from-[#6D28D9] to-[#E9D5FF]'
            : mode === 'thinking' || mode === 'connecting'
              ? 'bg-[#A855F7]/75'
              : active
                ? 'bg-gradient-to-t from-[#6D28D9] to-[#C084FC]'
                : 'bg-[#A49AB8]/30';
        return (
          <span
            key={i}
            className={`w-1 rounded-full ${heightClass} ${colorClass} transition-all duration-200 ${
              active ? 'zoya-bar' : 'scale-y-50'
            }`}
            style={{
              animationDelay: active ? delay : undefined,
              animationDuration: mode === 'speaking' ? '0.68s' : mode === 'thinking' ? '1.35s' : '1.05s',
            }}
          />
        );
      })}
    </div>
  );
}
