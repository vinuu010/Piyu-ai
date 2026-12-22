import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CalendarHeart,
  Check,
  Edit3,
  Heart,
  Mic,
  Paperclip,
  Send,
  ShieldCheck,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  DeviceActionResult,
  ImageAttachment,
  LiveSessionState,
} from '../types';
import type {
  CompanionSettings,
  ConversationStyle,
  PreferredLanguage,
  RelationshipProfile,
} from '../lib/companionSettings';
import { syncWakeUpGreeting } from '../lib/deviceBridge';
import { ActionCard } from './ActionCard';

interface GirlfriendModeViewProps {
  messages: ChatMessage[];
  liveState: LiveSessionState;
  liveUserDraft: string;
  liveZoyaDraft: string;
  sendingText: boolean;
  userName?: string;
  companionSettings: CompanionSettings;
  notificationPermission: NotificationPermission | 'unsupported';
  latestAction: DeviceActionResult | null;
  onDismissAction: () => void;
  onUpdateCompanionSettings: (updates: Partial<CompanionSettings>) => void;
  onRequestNotificationPermission: () => Promise<void>;
  onSendMessage: (
    text: string,
    attachment?: ImageAttachment | null,
    overrideMode?: 'girlfriend' | 'assistant'
  ) => Promise<void>;
  onStartVoice: () => void;
  onOpenVoiceMode: () => void;
  onClearChat: () => void;
  onOpenSettings: () => void;
}

const ROMANTIC_STARTERS = [
  'Piyu, kya kar rahi ho?',
  'Aaj mera mood kharab hai',
  'I love you Piyu',
  'Good morning Piyu',
  'Kuch cute ya funny sunao',
];

export function GirlfriendModeView({
  messages,
  liveState,
  liveUserDraft,
  liveZoyaDraft,
  sendingText,
  userName,
  companionSettings,
  notificationPermission,
  latestAction,
  onDismissAction,
  onUpdateCompanionSettings,
  onRequestNotificationPermission,
  onSendMessage,
  onStartVoice,
  onOpenVoiceMode,
  onClearChat,
  onOpenSettings,
}: GirlfriendModeViewProps) {
  const [inputText, setInputText] = useState('');
  const [attachment, setAttachment] = useState<ImageAttachment | null>(null);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [editingMemory, setEditingMemory] = useState(false);
  const [draftRel, setDraftRel] = useState<RelationshipProfile>(companionSettings.relationship);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const rel = companionSettings.relationship;
  const displayNickname = rel.nickname.trim() || userName?.split(' ')[0] || 'jaan';
  const isLiveActive =
    liveState === 'connecting' ||
    liveState === 'listening' ||
    liveState === 'thinking' ||
    liveState === 'speaking';

  useEffect(() => {
    setDraftRel(companionSettings.relationship);
  }, [companionSettings.relationship]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, liveUserDraft, liveZoyaDraft, sendingText]);

  function showNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3200);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAttachError(null);
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setAttachError('Only PNG, JPEG, WebP, or GIF images are supported.');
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
    await onSendMessage(text, att, 'girlfriend');
  }

  function saveRelationship(e: React.FormEvent) {
    e.preventDefault();
    onUpdateCompanionSettings({
      relationship: {
        nickname: draftRel.nickname.trim().slice(0, 40),
        conversationStyle: draftRel.conversationStyle,
        preferredLanguage: draftRel.preferredLanguage,
        birthday: draftRel.birthday,
        importantDates: draftRel.importantDates.trim().slice(0, 200),
        favoriteActivities: draftRel.favoriteActivities.trim().slice(0, 200),
      },
    });
    setEditingMemory(false);
    showNotice('Relationship preferences updated for Piyu.');
  }

  function clearRelationship() {
    const empty: RelationshipProfile = {
      nickname: '',
      conversationStyle: 'romantic',
      preferredLanguage: 'hinglish',
      birthday: '',
      importantDates: '',
      favoriteActivities: '',
    };
    setDraftRel(empty);
    onUpdateCompanionSettings({ relationship: empty });
    setEditingMemory(false);
    showNotice('Cleared saved relationship preferences.');
  }

  const liveStatusText =
    liveState === 'speaking'
      ? 'Speaking with you'
      : liveState === 'listening'
        ? 'Listening'
        : liveState === 'thinking'
          ? 'Thinking'
          : liveState === 'connecting'
            ? 'Connecting'
            : 'Online';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch animate-zoya-fade">
      {/* Left Column: Avatar Card + Relationship Memory + Scheduled Greetings */}
      <div className="lg:col-span-5 flex flex-col gap-5">
        {/* Romantic Companion Hero Card */}
        <section className="relative rounded-3xl bg-[#151027]/95 border border-white/[0.08] p-6 sm:p-7 overflow-hidden piyu-romantic-bg flex flex-col items-center text-center">
          {/* Animated floating hearts */}
          <div className="pointer-events-none absolute inset-x-0 top-10 h-28 flex justify-around px-10" aria-hidden="true">
            <Heart
              className="w-4 h-4 text-[#F472B6] fill-[#F472B6]/70 animate-piyu-heart"
              style={{ animationDelay: '0s' }}
            />
            <Heart
              className="w-3.5 h-3.5 text-[#C084FC] fill-[#C084FC]/70 animate-piyu-heart"
              style={{ animationDelay: '1.6s' }}
            />
            <Heart
              className="w-4 h-4 text-[#EC4899] fill-[#EC4899]/65 animate-piyu-heart"
              style={{ animationDelay: '3.1s' }}
            />
          </div>

          <p className="text-xs font-medium text-[#F9A8D4] mb-4">
            Piyu · {liveStatusText} · {rel.preferredLanguage === 'auto' ? 'Multilingual' : rel.preferredLanguage}
          </p>

          {/* Avatar with glowing heart halo */}
          <div className="relative w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center">
            <div
              className="absolute inset-0 rounded-full blur-2xl pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgba(236,72,153,0.42) 0%, rgba(168,85,247,0.28) 55%, transparent 78%)',
              }}
            />
            <button
              type="button"
              onClick={isLiveActive ? onOpenVoiceMode : onStartVoice}
              aria-label="Start voice call with Piyu"
              className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-2 border-[#F472B6]/60 piyu-heart-halo animate-zoya-float active:scale-95 transition-transform"
            >
              <img
                src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
                alt="Piyu AI companion avatar"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-[50%_35%]"
              />
            </button>
          </div>

          <h1 className="mt-5 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Hey {displayNickname}! ❤️
          </h1>
          <p className="mt-2 text-sm text-[#E9D5FF]/85 max-w-sm leading-relaxed">
            Finally aa gaye? Chalo, aaj thodi der mere saath baatein karo.
          </p>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 w-full">
            <button
              type="button"
              onClick={() => {
                onUpdateCompanionSettings({ personalityMode: 'girlfriend' });
                onStartVoice();
                onOpenVoiceMode();
              }}
              className="min-h-[46px] px-5 rounded-2xl piyu-romantic-gradient text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-[#EC4899]/25 hover:brightness-110 active:scale-[0.98] transition-all whitespace-nowrap"
            >
              <Mic className="w-4 h-4" />
              {isLiveActive ? 'Open Voice Call' : 'Talk by Voice'}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[46px] px-4 rounded-2xl bg-white/[0.06] border border-white/10 text-xs font-medium text-[#E9D5FF] hover:bg-white/10 transition-colors whitespace-nowrap"
            >
              Voice &amp; Privacy
            </button>
          </div>

          <p className="mt-5 text-[11px] text-[#A49AB8] flex items-center justify-center gap-1.5 leading-snug">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C084FC] shrink-0" />
            <span>Piyu is an AI companion, not a real human. Always private &amp; respectful.</span>
          </p>
        </section>

        {/* Relationship Memory Quick Card */}
        <section className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <CalendarHeart className="w-4 h-4 text-[#F472B6]" />
                Relationship Memory
              </h2>
              <p className="text-xs text-[#A49AB8] mt-0.5">
                Only saved when you approve it.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingMemory((v) => !v)}
              className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-medium text-white inline-flex items-center gap-1.5 hover:bg-white/10 whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              {editingMemory ? 'Cancel' : 'Edit'}
            </button>
          </div>

          {!editingMemory ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs pt-1 border-t border-white/[0.06]">
              <div>
                <dt className="text-[#A49AB8]">Nickname</dt>
                <dd className="text-white font-medium mt-0.5 truncate">
                  {rel.nickname || 'Not set'}
                </dd>
              </div>
              <div>
                <dt className="text-[#A49AB8]">Style</dt>
                <dd className="text-white font-medium mt-0.5 capitalize">
                  {rel.conversationStyle}
                </dd>
              </div>
              <div>
                <dt className="text-[#A49AB8]">Language</dt>
                <dd className="text-white font-medium mt-0.5 capitalize">
                  {rel.preferredLanguage}
                </dd>
              </div>
              <div>
                <dt className="text-[#A49AB8]">Birthday</dt>
                <dd className="text-white font-medium mt-0.5 tabular-nums">
                  {rel.birthday || 'Not set'}
                </dd>
              </div>
              {rel.favoriteActivities && (
                <div className="col-span-2">
                  <dt className="text-[#A49AB8]">Favorite activities</dt>
                  <dd className="text-white/90 mt-0.5">{rel.favoriteActivities}</dd>
                </div>
              )}
              {rel.importantDates && (
                <div className="col-span-2">
                  <dt className="text-[#A49AB8]">Important dates</dt>
                  <dd className="text-white/90 mt-0.5">{rel.importantDates}</dd>
                </div>
              )}
            </dl>
          ) : (
            <form onSubmit={saveRelationship} className="space-y-3 pt-2 border-t border-white/[0.06]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#A49AB8]">Preferred nickname</span>
                  <input
                    type="text"
                    value={draftRel.nickname}
                    onChange={(e) => setDraftRel((p) => ({ ...p, nickname: e.target.value }))}
                    placeholder="e.g. Jaan, Rahul"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#A49AB8]">Conversation style</span>
                  <select
                    value={draftRel.conversationStyle}
                    onChange={(e) =>
                      setDraftRel((p) => ({
                        ...p,
                        conversationStyle: e.target.value as ConversationStyle,
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white"
                  >
                    <option value="romantic">Romantic &amp; caring</option>
                    <option value="playful">Playful &amp; teasing</option>
                    <option value="sweet">Sweet &amp; comforting</option>
                    <option value="calm">Calm &amp; supportive</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#A49AB8]">Preferred language</span>
                  <select
                    value={draftRel.preferredLanguage}
                    onChange={(e) =>
                      setDraftRel((p) => ({
                        ...p,
                        preferredLanguage: e.target.value as PreferredLanguage,
                      }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white"
                  >
                    <option value="hinglish">Hinglish</option>
                    <option value="hindi">Hindi</option>
                    <option value="english">English</option>
                    <option value="auto">Auto-detect</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[#A49AB8]">Birthday</span>
                  <input
                    type="date"
                    value={draftRel.birthday}
                    onChange={(e) => setDraftRel((p) => ({ ...p, birthday: e.target.value }))}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white tabular-nums"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#A49AB8]">Important dates</span>
                <input
                  type="text"
                  value={draftRel.importantDates}
                  onChange={(e) => setDraftRel((p) => ({ ...p, importantDates: e.target.value }))}
                  placeholder="e.g. Mom's birthday, exam date"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-[#A49AB8]">Favorite activities</span>
                <input
                  type="text"
                  value={draftRel.favoriteActivities}
                  onChange={(e) =>
                    setDraftRel((p) => ({ ...p, favoriteActivities: e.target.value }))
                  }
                  placeholder="e.g. Late-night music, cricket, coffee"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white"
                />
              </label>
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={clearRelationship}
                  className="min-h-[38px] px-3 rounded-xl text-xs text-rose-300 hover:bg-rose-500/10"
                >
                  Delete all
                </button>
                <button
                  type="submit"
                  className="min-h-[38px] px-4 rounded-xl piyu-romantic-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Scheduled Greetings Quick Controls */}
        <section className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-[#C084FC]" />
              Scheduled Greetings
            </h2>
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={() => void onRequestNotificationPermission()}
                className="min-h-[32px] px-2.5 rounded-lg bg-[#A855F7]/20 text-[11px] font-medium text-[#E9D5FF]"
              >
                Allow Alerts
              </button>
            )}
          </div>

          <div className="divide-y divide-white/[0.06] text-xs">
            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-white/90">Good Morning</span>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label="Good morning time"
                  value={companionSettings.wakeUpTime}
                  onChange={(e) => {
                    onUpdateCompanionSettings({ wakeUpTime: e.target.value });
                    if (companionSettings.wakeUpEnabled) {
                      const res = syncWakeUpGreeting(true, e.target.value);
                      showNotice(res.message);
                    }
                  }}
                  className="min-h-[34px] px-2 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = !companionSettings.wakeUpEnabled;
                    onUpdateCompanionSettings({ wakeUpEnabled: next });
                    const res = syncWakeUpGreeting(next, companionSettings.wakeUpTime);
                    showNotice(res.message);
                  }}
                  className={`min-h-[34px] min-w-[48px] px-2.5 rounded-lg font-semibold ${
                    companionSettings.wakeUpEnabled
                      ? 'piyu-romantic-gradient text-white'
                      : 'bg-[#090714] border border-white/10 text-[#A49AB8]'
                  }`}
                >
                  {companionSettings.wakeUpEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-white/90">Good Night</span>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label="Good night time"
                  value={companionSettings.goodNightTime}
                  onChange={(e) =>
                    onUpdateCompanionSettings({ goodNightTime: e.target.value })
                  }
                  className="min-h-[34px] px-2 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCompanionSettings({
                      goodNightEnabled: !companionSettings.goodNightEnabled,
                    })
                  }
                  className={`min-h-[34px] min-w-[48px] px-2.5 rounded-lg font-semibold ${
                    companionSettings.goodNightEnabled
                      ? 'piyu-romantic-gradient text-white'
                      : 'bg-[#090714] border border-white/10 text-[#A49AB8]'
                  }`}
                >
                  {companionSettings.goodNightEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="py-2.5 flex items-center justify-between gap-2">
              <span className="text-white/90">Daily Check-in</span>
              <div className="flex items-center gap-2">
                <input
                  type="time"
                  aria-label="Daily check-in time"
                  value={companionSettings.dailyCheckInTime}
                  onChange={(e) =>
                    onUpdateCompanionSettings({ dailyCheckInTime: e.target.value })
                  }
                  className="min-h-[34px] px-2 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-white tabular-nums"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCompanionSettings({
                      dailyCheckInEnabled: !companionSettings.dailyCheckInEnabled,
                    })
                  }
                  className={`min-h-[34px] min-w-[48px] px-2.5 rounded-lg font-semibold ${
                    companionSettings.dailyCheckInEnabled
                      ? 'piyu-romantic-gradient text-white'
                      : 'bg-[#090714] border border-white/10 text-[#A49AB8]'
                  }`}
                >
                  {companionSettings.dailyCheckInEnabled ? 'On' : 'Off'}
                </button>
              </div>
            </div>

            <div className="pt-2.5 flex items-center justify-between gap-2">
              <span className="text-white/90">Birthday Wishes</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateCompanionSettings({
                    birthdayWishEnabled: !companionSettings.birthdayWishEnabled,
                  })
                }
                className={`min-h-[34px] min-w-[48px] px-2.5 rounded-lg font-semibold ${
                  companionSettings.birthdayWishEnabled
                    ? 'piyu-romantic-gradient text-white'
                    : 'bg-[#090714] border border-white/10 text-[#A49AB8]'
                }`}
              >
                {companionSettings.birthdayWishEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>
          {notice && <p className="text-[11px] text-emerald-400">{notice}</p>}
        </section>
      </div>

      {/* Right Column: Live Romantic Conversation Space (shared history across modes) */}
      <section className="lg:col-span-7 flex flex-col min-h-[540px] lg:h-[calc(100vh-11rem)] rounded-3xl bg-[#151027]/95 border border-white/[0.08] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-3 bg-[#151027]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-full overflow-hidden border border-[#F472B6]/50 shrink-0 bg-[#090714]">
              <img
                src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
                alt="Piyu"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-[50%_35%]"
              />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-white truncate">Piyu · Girlfriend Mode</h2>
              <p className="text-[11px] text-[#F9A8D4]/85 flex items-center gap-1.5 truncate">
                {liveState === 'speaking' ? (
                  <>
                    <Volume2 className="w-3 h-3" />
                    <span>Speaking live voice…</span>
                  </>
                ) : (
                  <span>Shared chat history · Switching modes keeps every message</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                aria-label="Clear conversation history"
                className="min-w-[40px] min-h-[40px] rounded-xl text-[#A49AB8] hover:text-rose-300 hover:bg-white/5 flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearChat();
                    setConfirmClear(false);
                  }}
                  className="min-h-[34px] px-2.5 rounded-lg bg-rose-600 text-white text-[11px] font-semibold whitespace-nowrap"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[34px] px-2 rounded-lg bg-white/10 text-white text-[11px] whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {latestAction && (
          <div className="px-4 pt-3">
            <ActionCard action={latestAction} onDismiss={onDismissAction} />
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-4">
          {messages.length === 0 && !liveUserDraft && !liveZoyaDraft ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto space-y-5 py-6">
              <div className="space-y-2">
                <h3 className="text-xl font-semibold text-white">
                  Baatein karein, {displayNickname}? ❤️
                </h3>
                <p className="text-sm text-[#A49AB8]">
                  Tap a prompt below or write anything in Hindi, English, or Hinglish. Replies are generated live by AI.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {ROMANTIC_STARTERS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => void onSendMessage(sample, null, 'girlfriend')}
                    className="min-h-[40px] px-3.5 rounded-2xl bg-[#1D1730] border border-[#EC4899]/25 text-xs text-white/95 hover:border-[#F472B6]/60 hover:bg-[#271C3C] transition-colors whitespace-nowrap"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[76%] rounded-3xl px-4 py-3 text-sm leading-relaxed space-y-2 ${
                      msg.role === 'user'
                        ? 'piyu-romantic-gradient text-white rounded-br-md shadow-md shadow-[#EC4899]/20'
                        : 'bg-[#1D1730] border border-[#F472B6]/20 text-white/95 rounded-bl-md'
                    }`}
                  >
                    {msg.attachmentPreviewUrl && (
                      <img
                        src={msg.attachmentPreviewUrl}
                        alt={msg.attachmentName || 'Attached image'}
                        className="max-h-52 rounded-2xl object-cover border border-white/10"
                      />
                    )}
                    <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                  </div>
                  <span className="mt-1 px-2 text-[11px] text-[#A49AB8] tabular-nums">
                    {msg.source === 'voice' ? 'Voice' : 'Text'} · {msg.timestamp}
                  </span>
                </div>
              ))}

              {liveUserDraft && (
                <div className="flex justify-end">
                  <div className="max-w-[80%] rounded-3xl rounded-br-md px-4 py-3 text-sm piyu-romantic-gradient text-white opacity-90">
                    {liveUserDraft}
                  </div>
                </div>
              )}

              {liveZoyaDraft && (
                <div className="flex justify-start">
                  <div className="max-w-[80%] rounded-3xl rounded-bl-md px-4 py-3 text-sm bg-[#1D1730] border border-[#F472B6]/30 text-white">
                    {liveZoyaDraft}
                  </div>
                </div>
              )}

              {sendingText && (
                <div className="flex justify-start">
                  <div className="rounded-3xl rounded-bl-md px-4 py-3.5 bg-[#1D1730] border border-[#F472B6]/20 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#F472B6] zoya-dot" />
                    <span
                      className="w-2 h-2 rounded-full bg-[#C084FC] zoya-dot"
                      style={{ animationDelay: '0.16s' }}
                    />
                    <span
                      className="w-2 h-2 rounded-full bg-[#A855F7] zoya-dot"
                      style={{ animationDelay: '0.32s' }}
                    />
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </>
          )}
        </div>

        {/* Romantic Starter Chips when conversation already started */}
        {messages.length > 0 && (
          <div className="px-4 py-2 border-t border-white/[0.06] flex gap-2 overflow-x-auto">
            {ROMANTIC_STARTERS.slice(0, 4).map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={sendingText}
                onClick={() => void onSendMessage(sample, null, 'girlfriend')}
                className="min-h-[34px] px-3 rounded-xl bg-[#1D1730] border border-white/[0.08] text-[11px] text-[#E9D5FF] hover:border-[#F472B6]/50 whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                {sample}
              </button>
            ))}
          </div>
        )}

        {/* Message Composer */}
        <div className="p-3 sm:p-4 border-t border-white/[0.08] bg-[#151027]">
          {attachment && (
            <div className="mb-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1D1730] border border-[#F472B6]/30 text-xs text-white">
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
                className="text-[#A49AB8] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {attachError && <p className="mb-2 text-xs text-rose-300">{attachError}</p>}

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#090714] border border-white/12 focus-within:border-[#F472B6]/60 transition-colors"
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
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/5 shrink-0"
            >
              <Paperclip className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Message Piyu, ${displayNickname}…`}
              className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-[#A49AB8]/70 px-1 focus:outline-none"
            />
            <button
              type="button"
              onClick={onOpenVoiceMode}
              aria-label="Open voice companion mode"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#F472B6] hover:bg-[#EC4899]/15 shrink-0"
            >
              <Mic className="w-4 h-4" />
            </button>
            <button
              type="submit"
              disabled={(!inputText.trim() && !attachment) || sendingText}
              aria-label="Send message"
              className="min-w-[44px] min-h-[44px] rounded-xl piyu-romantic-gradient text-white flex items-center justify-center disabled:opacity-40 shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
