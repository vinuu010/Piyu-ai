import {
  Mic,
  MicOff,
  Pause,
  Play,
  Square,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  DeviceActionResult,
  LiveSessionState,
  VoicePreset,
} from '../types';
import { AudioWaveform, ZoyaOrb } from './ZoyaOrb';
import { ActionCard } from './ActionCard';

interface VoiceModeViewProps {
  voiceName: VoicePreset;
  voiceSpeed: number;
  voicePitchCents: number;
  personalityMode: 'girlfriend' | 'assistant';
  liveState: LiveSessionState;
  orbScale: number;
  muted: boolean;
  paused: boolean;
  liveError: string | null;
  liveUserDraft: string;
  liveZoyaDraft: string;
  lastUserText: string;
  lastZoyaText: string;
  latestAction: DeviceActionResult | null;
  onDismissAction: () => void;
  onChangeVoiceSpeed: (speed: number) => void;
  onChangeVoicePitch: (cents: number) => void;
  onChangePersonalityMode: (mode: 'girlfriend' | 'assistant') => void;
  onStartVoice: () => void;
  onStopVoice: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onClose: () => void;
}

export function VoiceModeView({
  voiceName,
  voiceSpeed,
  voicePitchCents,
  personalityMode,
  liveState,
  orbScale,
  muted,
  paused,
  liveError,
  liveUserDraft,
  liveZoyaDraft,
  lastUserText,
  lastZoyaText,
  latestAction,
  onDismissAction,
  onChangeVoiceSpeed,
  onChangeVoicePitch,
  onChangePersonalityMode,
  onStartVoice,
  onStopVoice,
  onTogglePause,
  onToggleMute,
  onInterrupt,
  onClose,
}: VoiceModeViewProps) {
  const isActive =
    liveState === 'connecting' ||
    liveState === 'listening' ||
    liveState === 'thinking' ||
    liveState === 'speaking';

  const stateTitle = paused
    ? 'Paused'
    : liveState === 'connecting'
      ? 'Connecting…'
      : liveState === 'listening'
        ? muted
          ? 'Muted'
          : 'Listening · Mic Active'
        : liveState === 'thinking'
          ? 'Thinking'
          : liveState === 'speaking'
            ? 'Speaking'
            : liveState === 'error'
              ? 'Disconnected'
              : 'Idle';

  const stateSubtitle = paused
    ? 'Microphone audio is paused. Tap Resume whenever you are ready.'
    : liveState === 'listening'
      ? muted
        ? 'Tap unmute to continue talking.'
        : 'Speak naturally in Hindi, English, Hinglish, Marathi, or any supported language.'
      : liveState === 'speaking'
        ? 'Speak anytime or tap Stop Speaking to interrupt.'
        : liveState === 'thinking'
          ? 'Processing your request…'
          : 'Tap the glowing microphone to start a live voice conversation.';

  const userTranscript = liveUserDraft || lastUserText;
  const zoyaTranscript = liveZoyaDraft || lastZoyaText;

  return (
    <div className="min-h-[calc(100vh-8.5rem)] lg:min-h-[calc(100vh-6rem)] rounded-3xl bg-[#090714] border border-white/[0.08] zoya-surface-bg flex flex-col justify-between p-6 sm:p-10 animate-zoya-fade relative overflow-hidden">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4 relative z-10">
        <div>
          <p className="text-xs font-medium text-[#C084FC]">
            Gemini Live · {voiceName}
          </p>
          <h2 className="text-lg font-semibold text-white mt-0.5">
            Voice Mode
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Exit voice mode"
          className="min-w-[44px] min-h-[44px] rounded-2xl bg-[#1D1730] border border-white/10 flex items-center justify-center text-white/80 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Center Orb + State */}
      <div className="my-6 flex flex-col items-center text-center relative z-10">
        <ZoyaOrb
          state={liveState}
          scale={orbScale}
          size="lg"
          onClick={() => (isActive ? onStopVoice() : onStartVoice())}
          ariaLabel={isActive ? 'Stop voice conversation' : 'Start voice conversation'}
        />

        <p className="mt-4 text-xs font-semibold uppercase tracking-[0.2em] text-[#C084FC]">
          {stateTitle}
        </p>
        <p className="mt-2 text-sm text-[#A49AB8] max-w-md">{stateSubtitle}</p>

        <div className="mt-5">
          <AudioWaveform active={isActive} mode={liveState} bars={22} />
        </div>

        {liveError && (
          <p className="mt-3 text-xs text-rose-300 max-w-sm">{liveError}</p>
        )}

        {/* Live Transcript Preview */}
        {(userTranscript || zoyaTranscript) && (
          <div className="mt-6 w-full max-w-xl rounded-2xl bg-[#151027]/85 border border-white/[0.08] p-4 space-y-2.5 text-left">
            {userTranscript && (
              <p className="text-xs text-[#A49AB8]">
                <span className="font-semibold text-white/80 mr-1.5">You:</span>
                {userTranscript}
              </p>
            )}
            {zoyaTranscript && (
              <p className="text-sm text-white leading-relaxed">
                <span className="font-semibold text-[#C084FC] mr-1.5">Piyu:</span>
                {zoyaTranscript}
              </p>
            )}
          </div>
        )}

        {latestAction && (
          <div className="mt-4 w-full max-w-xl text-left">
            <ActionCard action={latestAction} onDismiss={onDismissAction} />
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="flex flex-col items-center gap-3 relative z-10">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isActive ? (
            <button
              type="button"
              onClick={onStartVoice}
              className="min-w-[68px] min-h-[68px] px-8 rounded-full zoya-glow-btn text-white text-sm font-semibold inline-flex items-center justify-center gap-2.5 hover:brightness-110 active:scale-95 transition-all"
            >
              <Mic className="w-6 h-6" />
              Start Listening
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={paused ? 'Resume voice session' : 'Pause voice session'}
                className="min-h-[58px] px-5 rounded-full bg-[#1D1730] border border-[#A855F7]/40 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#A855F7]/20 transition-colors"
              >
                {paused ? (
                  <Play className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Pause className="w-4 h-4 text-[#C084FC]" />
                )}
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                className="min-w-[58px] min-h-[58px] rounded-full bg-[#1D1730] border border-white/15 flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                {muted ? <MicOff className="w-6 h-6 text-rose-300" /> : <Mic className="w-6 h-6 text-[#C084FC]" />}
              </button>
              {liveState === 'speaking' && !paused && (
                <button
                  type="button"
                  onClick={onInterrupt}
                  className="min-h-[58px] px-6 rounded-full bg-[#1D1730] border border-[#A855F7]/45 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#A855F7]/20 transition-colors"
                >
                  <VolumeX className="w-5 h-5 text-[#C084FC]" />
                  Stop Speaking
                </button>
              )}
              <button
                type="button"
                onClick={onStopVoice}
                className="min-h-[58px] px-6 rounded-full bg-rose-600 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-rose-500 transition-colors"
              >
                <Square className="w-4 h-4 fill-current" />
                End Conversation
              </button>
            </>
          )}
        </div>
        {/* Voice Tone, Speed & Pitch Controls */}
        <div className="w-full max-w-xl rounded-2xl bg-[#151027]/85 border border-white/[0.08] p-4 space-y-3 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-white">Voice Tone &amp; Tuning</p>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-[#090714] border border-white/10">
              {(['girlfriend', 'assistant'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangePersonalityMode(m)}
                  className={`min-h-[28px] px-2.5 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                    personalityMode === m
                      ? m === 'girlfriend'
                        ? 'piyu-romantic-gradient text-white'
                        : 'zoya-gradient text-white'
                      : 'text-[#A49AB8] hover:text-white'
                  }`}
                >
                  {m === 'girlfriend' ? 'Girlfriend ❤️' : 'Assistant'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#A49AB8]">Speed</span>
                <span className="font-mono tabular-nums text-white">{voiceSpeed.toFixed(2)}×</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.25}
                step={0.05}
                value={voiceSpeed}
                aria-label="Voice playback speed"
                onChange={(e) => onChangeVoiceSpeed(Number(e.target.value))}
                className="w-full accent-[#A855F7]"
              />
            </label>

            <label className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#A49AB8]">Pitch</span>
                <span className="font-mono tabular-nums text-white">
                  {voicePitchCents > 0 ? `+${voicePitchCents}` : voicePitchCents}¢
                </span>
              </div>
              <input
                type="range"
                min={-200}
                max={200}
                step={25}
                value={voicePitchCents}
                aria-label="Voice playback pitch"
                onChange={(e) => onChangeVoicePitch(Number(e.target.value))}
                className="w-full accent-[#EC4899]"
              />
            </label>
          </div>
          {(voiceSpeed !== 1 || voicePitchCents !== 0) && (
            <button
              type="button"
              onClick={() => {
                onChangeVoiceSpeed(1);
                onChangeVoicePitch(0);
              }}
              className="text-[11px] text-[#C084FC] hover:text-white underline underline-offset-2"
            >
              Reset speed &amp; pitch
            </button>
          )}
        </div>

        <p className="text-[11px] text-[#A49AB8]/80">
          Voice activates only when you tap Start. No background listening or wake word.
        </p>
      </div>
    </div>
  );
}
