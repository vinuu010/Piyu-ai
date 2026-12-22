import { useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  CheckSquare,
  Film,
  Globe,
  Languages,
  MessageCircle,
  Mic,
  MicOff,
  NotebookPen,
  Paperclip,
  PenTool,
  Phone,
  Send,
  Settings,
  Square,
  Video,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppScreen,
  DeviceActionResult,
  ImageAttachment,
  LiveSessionState,
} from '../types';
import { AudioWaveform, ZoyaOrb } from './ZoyaOrb';
import { ActionCard } from './ActionCard';

interface HomeViewProps {
  userName?: string;
  liveState: LiveSessionState;
  orbScale: number;
  muted: boolean;
  liveError: string | null;
  sendingText: boolean;
  onStartVoice: () => void;
  onStopVoice: () => void;
  onToggleMute: () => void;
  onInterrupt: () => void;
  onOpenVoiceScreen: () => void;
  onNavigate: (screen: AppScreen) => void;
  onSendMessage: (text: string, attachment?: ImageAttachment | null) => Promise<void>;
  latestAction: DeviceActionResult | null;
  onDismissAction: () => void;
}

const QUICK_ACTIONS: Array<{
  screen: AppScreen;
  label: string;
  subtitle: string;
  icon: typeof Mic;
}> = [
  { screen: 'chat', label: 'AI Chat', subtitle: 'Talk & attach', icon: MessageCircle },
  { screen: 'search', label: 'Internet Search', subtitle: 'Live sources', icon: Globe },
  { screen: 'youtube', label: 'YouTube Assistant', subtitle: 'Titles & scripts', icon: Video },
  { screen: 'instagram', label: 'Instagram Assistant', subtitle: 'Captions & Reels', icon: Film },
  { screen: 'notes', label: 'Notes', subtitle: 'Capture ideas', icon: NotebookPen },
  { screen: 'tasks', label: 'Tasks', subtitle: 'Daily checklist', icon: CheckSquare },
  { screen: 'reminders', label: 'Reminders', subtitle: 'Alerts & .ics', icon: Bell },
  { screen: 'study', label: 'Study Assistant', subtitle: 'Learn & math', icon: BookOpen },
  { screen: 'translate', label: 'Translation', subtitle: 'Any language', icon: Languages },
  { screen: 'writing', label: 'Writing Assistant', subtitle: 'Emails & drafts', icon: PenTool },
  { screen: 'phone', label: 'Phone Assistant', subtitle: 'Apps & calling', icon: Phone },
  { screen: 'settings', label: 'Settings', subtitle: 'Voice & memory', icon: Settings },
];

export function HomeView({
  userName,
  liveState,
  orbScale,
  muted,
  liveError,
  sendingText,
  onStartVoice,
  onStopVoice,
  onToggleMute,
  onInterrupt,
  onOpenVoiceScreen,
  onNavigate,
  onSendMessage,
  latestAction,
  onDismissAction,
}: HomeViewProps) {
  const [inputText, setInputText] = useState('');
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const isLiveActive =
    liveState === 'connecting' ||
    liveState === 'listening' ||
    liveState === 'thinking' ||
    liveState === 'speaking';

  const statusText =
    liveState === 'connecting'
      ? 'Connecting Gemini Live…'
      : liveState === 'listening'
        ? muted
          ? 'Microphone muted'
          : 'Listening…'
        : liveState === 'thinking'
          ? 'Processing…'
          : liveState === 'speaking'
            ? 'Speaking…'
            : liveState === 'error'
              ? 'Voice disconnected'
              : 'Online and Ready';

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setAttachError('Only PNG, JPEG, WebP, or GIF images can be attached.');
      return;
    }
    if (file.size > 3.2 * 1024 * 1024) {
      setAttachError('Please select an image smaller than 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setAttachment({
        name: file.name,
        mimeType: file.type,
        data: base64,
        previewUrl: result,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if ((!inputText.trim() && !attachment) || sendingText) return;
    const text = inputText.trim();
    const att = attachment;
    setInputText('');
    setAttachment(null);
    await onSendMessage(text, att);
    onNavigate('chat');
  }

  return (
    <div className="space-y-8 animate-zoya-fade">
      {/* Hero Companion Center */}
      <section className="relative rounded-3xl bg-[#151027]/85 border border-white/[0.08] p-6 sm:p-10 overflow-hidden zoya-surface-bg">
        <div className="flex flex-col items-center text-center max-w-2xl mx-auto">
          {/* Status badge */}
          <div className="inline-flex items-center gap-2 text-xs font-medium text-[#C084FC] mb-5">
            <span className="w-2 h-2 rounded-full bg-[#A855F7] shadow-[0_0_10px_#A855F7]" />
            <span>Piyu · {statusText}</span>
          </div>

          {/* Glowing Orb */}
          <ZoyaOrb
            state={liveState}
            scale={orbScale}
            size="md"
            onClick={onOpenVoiceScreen}
            ariaLabel="Open full-screen voice mode"
          />

          {/* Greeting */}
          <h1 className="mt-4 text-2xl sm:text-4xl font-bold tracking-tight text-white">
            Hey{userName ? ` ${userName}` : ''}! I&apos;m Piyu 💜
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#A49AB8] max-w-md">
            I&apos;m here. What would you like to do today?
          </p>

          {/* Animated Waveform */}
          <div className="mt-5">
            <AudioWaveform active={isLiveActive} mode={liveState} bars={16} />
          </div>

          {liveError && (
            <p className="mt-3 text-xs text-rose-300 max-w-sm">{liveError}</p>
          )}

          {/* Voice Interaction Buttons */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {!isLiveActive ? (
              <button
                type="button"
                onClick={onStartVoice}
                className="min-h-[54px] px-7 rounded-2xl zoya-glow-btn text-white text-sm font-semibold inline-flex items-center gap-2.5 hover:brightness-110 active:scale-[0.97] transition-all whitespace-nowrap"
              >
                <Mic className="w-5 h-5" />
                Talk to Piyu
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="min-h-[48px] px-5 rounded-2xl bg-[#1D1730] border border-white/15 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-white/10 transition-colors"
                >
                  {muted ? <MicOff className="w-4 h-4 text-rose-300" /> : <Mic className="w-4 h-4 text-[#C084FC]" />}
                  {muted ? 'Unmute' : 'Mute'}
                </button>
                {liveState === 'speaking' && (
                  <button
                    type="button"
                    onClick={onInterrupt}
                    className="min-h-[48px] px-5 rounded-2xl bg-[#1D1730] border border-[#A855F7]/40 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-[#A855F7]/20 transition-colors"
                  >
                    <VolumeX className="w-4 h-4 text-[#C084FC]" />
                    Stop Speaking
                  </button>
                )}
                <button
                  type="button"
                  onClick={onStopVoice}
                  className="min-h-[48px] px-5 rounded-2xl bg-rose-600/90 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-rose-500 transition-colors"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  End
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onOpenVoiceScreen}
              className="min-h-[48px] px-4 rounded-2xl bg-white/[0.06] border border-white/10 text-xs font-medium text-[#E9D5FF] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Voice Mode
            </button>
          </div>

          {/* Quick Message Composer */}
          <div className="w-full max-w-xl mt-7 space-y-2">
            {attachment && (
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1D1730] border border-[#A855F7]/30 text-xs text-white">
                <img
                  src={attachment.previewUrl}
                  alt={attachment.name}
                  className="w-7 h-7 rounded-lg object-cover"
                />
                <span className="max-w-[160px] truncate">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="p-0.5 text-[#A49AB8] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            {attachError && <p className="text-xs text-rose-300">{attachError}</p>}

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#090714]/80 border border-white/12 focus-within:border-[#A855F7]/60 transition-colors"
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Attach image"
                className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/5 transition-colors shrink-0"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Message Piyu in Hindi, English, or Hinglish…"
                className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-[#A49AB8]/70 px-1 focus:outline-none"
              />
              <button
                type="button"
                onClick={onOpenVoiceScreen}
                aria-label="Switch to voice input"
                className="min-w-[42px] min-h-[42px] rounded-xl flex items-center justify-center text-[#C084FC] hover:bg-[#A855F7]/15 transition-colors shrink-0"
              >
                <Mic className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={(!inputText.trim() && !attachment) || sendingText}
                aria-label="Send message"
                className="min-w-[42px] min-h-[42px] rounded-xl zoya-glow-btn text-white flex items-center justify-center disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </section>

      {latestAction && (
        <ActionCard action={latestAction} onDismiss={onDismissAction} />
      )}

      {/* 12 Compact Quick Action Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Quick Actions</h2>
          <p className="text-xs text-[#A49AB8]">12 tools</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map(({ screen, label, subtitle, icon: Icon }) => (
            <button
              key={screen}
              type="button"
              onClick={() => onNavigate(screen)}
              className="group min-h-[88px] p-4 rounded-2xl bg-[#1D1730]/85 border border-white/[0.08] hover:border-[#A855F7]/50 hover:bg-[#231B3A] active:scale-[0.98] transition-all text-left flex flex-col justify-between gap-3"
            >
              <div className="w-9 h-9 rounded-xl bg-[#A855F7]/15 border border-[#A855F7]/25 flex items-center justify-center text-[#C084FC] group-hover:scale-105 transition-transform">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{label}</p>
                <p className="text-[11px] text-[#A49AB8] truncate mt-0.5">{subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
