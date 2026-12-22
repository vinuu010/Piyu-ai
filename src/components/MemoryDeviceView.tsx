import { useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Edit3,
  Heart,
  Layers,
  Mic,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
} from 'lucide-react';
import type {
  DeviceActionResult,
  LiveSessionState,
  MemoryCategory,
  MemoryItem,
  UserProfile,
  VoicePreset,
} from '../types';
import type {
  CompanionSettings,
  NotificationTone,
  PersonalityMode,
} from '../lib/companionSettings';
import {
  ANDROID_FLOATING_BUBBLE_SERVICE_CODE,
  ANDROID_FOREGROUND_SERVICE_CODE,
  ANDROID_MANIFEST_COMPANION_SNIPPET,
  getBatteryStatus,
  getPlatform,
  hasOverlayPermission,
  KOTLIN_BRIDGE_CODE,
  openBatteryOptimizationSettings,
  openNotificationListenerSettings,
  requestNativeOverlayPermission,
  syncCallerAnnouncement,
  syncNativeBackgroundCompanion,
  syncNativeFloatingBubble,
  syncWakeUpGreeting,
} from '../lib/deviceBridge';

interface MemoryDeviceViewProps {
  mode: 'settings' | 'phone';
  isSignedIn: boolean;
  onSignIn: () => void;
  profile: UserProfile | null;
  memories: MemoryItem[];
  actionLog: DeviceActionResult[];
  notificationPermission: NotificationPermission | 'unsupported';
  micPermission: PermissionState | 'unknown';
  companionSettings: CompanionSettings;
  liveState: LiveSessionState;
  voicePaused: boolean;
  onUpdateCompanionSettings: (updates: Partial<CompanionSettings>) => void;
  onRequestNotificationPermission: () => Promise<void>;
  onCheckMicPermission: () => Promise<void>;
  onStartVoice: () => void;
  onToggleVoicePause: () => void;
  onStopVoice: () => void;
  onUpdateProfile: (
    updates: Partial<Pick<UserProfile, 'displayName' | 'memoryEnabled' | 'voiceName' | 'theme'>>
  ) => Promise<void>;
  onAddMemory: (content: string, category: MemoryCategory) => Promise<void>;
  onUpdateMemory: (
    id: string,
    updates: { content?: string; category?: MemoryCategory; active?: boolean }
  ) => Promise<void>;
  onDeleteMemory: (id: string) => Promise<void>;
  onClearAllData: () => Promise<void>;
  onTestDeviceAction: (action: 'whatsapp' | 'youtube' | 'instagram' | 'contact' | 'settings') => void;
}

const VOICE_OPTIONS: Array<{ id: VoicePreset; note: string }> = [
  { id: 'Zephyr', note: 'Warm & conversational' },
  { id: 'Aoede', note: 'Gentle & expressive' },
  { id: 'Kore', note: 'Clear & crisp' },
  { id: 'Leda', note: 'Friendly & playful' },
  { id: 'Callirrhoe', note: 'Calm & caring' },
  { id: 'Autonoe', note: 'Bright & upbeat' },
];

const CAPABILITY_ROWS = [
  { name: 'Gemini Live voice-to-voice', web: 'Supported', android: 'Supported' },
  { name: 'Natural interruptions & auto-language', web: 'Supported', android: 'Supported' },
  { name: 'Open WhatsApp / YouTube / Instagram', web: 'Deep link confirmation', android: 'Direct Intent' },
  { name: 'Open Phone Settings / Camera', web: 'Unavailable on web', android: 'Direct Intent' },
  { name: 'Dial phone number (makeCall)', web: 'tel: dialer link', android: 'ACTION_DIAL Intent' },
  { name: 'Search contacts (callContact)', web: 'Unavailable on web', android: 'Contacts API + permission' },
  { name: 'Incoming caller announcement', web: 'Unavailable on web', android: 'Native PhoneStateListener' },
  { name: 'Notification reading', web: 'Unavailable on web', android: 'NotificationListenerService' },
  { name: 'Background companion & voice controls', web: 'Limited by browser tab', android: 'Foreground service + notif controls' },
  { name: 'Floating assistant bubble', web: 'In-app draggable bubble', android: 'Overlay API + permission' },
  { name: 'Always-on wake word / background mic', web: 'Disabled by design', android: 'Disabled by design' },
];

export function MemoryDeviceView({
  mode,
  isSignedIn,
  onSignIn,
  profile,
  memories,
  actionLog,
  notificationPermission,
  micPermission,
  companionSettings,
  liveState,
  voicePaused,
  onUpdateCompanionSettings,
  onRequestNotificationPermission,
  onCheckMicPermission,
  onStartVoice,
  onToggleVoicePause,
  onStopVoice,
  onUpdateProfile,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onClearAllData,
  onTestDeviceAction,
}: MemoryDeviceViewProps) {
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState<MemoryCategory>('preference');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState('');
  const [copiedKotlin, setCopiedKotlin] = useState(false);
  const [androidTab, setAndroidTab] = useState<'bridge' | 'service' | 'bubble' | 'manifest'>('bridge');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const platform = getPlatform();
  const isLiveActive =
    liveState === 'connecting' ||
    liveState === 'listening' ||
    liveState === 'thinking' ||
    liveState === 'speaking';

  const activeCodeSnippet =
    androidTab === 'service'
      ? ANDROID_FOREGROUND_SERVICE_CODE
      : androidTab === 'bubble'
        ? ANDROID_FLOATING_BUBBLE_SERVICE_CODE
        : androidTab === 'manifest'
          ? ANDROID_MANIFEST_COMPANION_SNIPPET
          : KOTLIN_BRIDGE_CODE;

  async function copyKotlin() {
    try {
      await navigator.clipboard.writeText(activeCodeSnippet);
      setCopiedKotlin(true);
      setTimeout(() => setCopiedKotlin(false), 1800);
    } catch {
      // Clipboard blocked
    }
  }

  function showNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => setNotice(null), 3500);
  }

  if (mode === 'phone') {
    return (
      <div className="space-y-6 animate-zoya-fade">
        <section className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 space-y-6 zoya-surface-bg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#A855F7]/15 border border-[#A855F7]/30 flex items-center justify-center text-[#C084FC] shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">Phone Assistant & Android Bridge</h2>
                <p className="text-sm text-[#A49AB8] mt-0.5">
                  Runtime: {platform === 'android_native' ? 'Native Android WebView Bridge connected' : 'Standard Web Browser'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['whatsapp', 'Open WhatsApp'],
                  ['youtube', 'Open YouTube'],
                  ['instagram', 'Open Instagram'],
                  ['contact', 'Test Contact Call'],
                  ['settings', 'Phone Settings'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onTestDeviceAction(key)}
                  className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold bg-[#1D1730] border border-white/10 text-white hover:border-[#A855F7]/50 whitespace-nowrap"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-[#A49AB8]">
                  <th className="py-2.5 pr-4">Capability</th>
                  <th className="py-2.5 pr-4">Web Browser</th>
                  <th className="py-2.5">Android APK (WebView Bridge)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {CAPABILITY_ROWS.map((row) => (
                  <tr key={row.name}>
                    <td className="py-3 pr-4 text-white">{row.name}</td>
                    <td className="py-3 pr-4 text-xs text-[#A49AB8]">{row.web}</td>
                    <td className="py-3 text-xs text-[#E9D5FF]">{row.android}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {actionLog.length > 0 && (
            <div className="pt-4 border-t border-white/[0.08] space-y-2">
              <h3 className="text-sm font-semibold text-white">Recent Action Results</h3>
              <ul className="divide-y divide-white/[0.06]">
                {actionLog.slice(0, 6).map((entry, idx) => (
                  <li key={`${entry.timestamp}-${idx}`} className="py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-white/90">{entry.action} — {entry.message}</span>
                    <span className="font-mono tabular-nums text-[#C084FC] whitespace-nowrap">{entry.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">Native Android APK Companion Code</h3>
                <p className="text-xs text-[#A49AB8]">
                  Complete Kotlin project ready in <code className="font-mono text-[#E9D5FF]">android-app/</code> (with Gradle, splash screen, icon, manifest &amp; APK build guide). Never put API keys inside the APK.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyKotlin()}
                className="min-h-[38px] px-3.5 rounded-xl border border-white/15 text-xs font-medium text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                {copiedKotlin ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKotlin ? 'Copied' : 'Copy Code'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['bridge', 'ZoyaAndroidBridge.kt'],
                  ['service', 'Foreground Service'],
                  ['bubble', 'Floating Bubble'],
                  ['manifest', 'Manifest & Capacitor'],
                ] as const
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setAndroidTab(tab)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-medium transition-colors whitespace-nowrap ${
                    androidTab === tab
                      ? 'zoya-gradient text-white'
                      : 'bg-[#1D1730] border border-white/10 text-[#A49AB8] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <pre className="p-4 rounded-2xl bg-[#090714] border border-white/[0.08] text-[#E9D5FF] text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
              {activeCodeSnippet}
            </pre>
          </div>
        </section>
      </div>
    );
  }

  // Settings & Memory view
  return (
    <div className="space-y-6 animate-zoya-fade">
      <section className="rounded-3xl bg-[#151027]/90 border border-white/[0.08] p-6 sm:p-8 space-y-6 zoya-surface-bg">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-white">Settings & Memory</h2>
            <p className="text-sm text-[#A49AB8] mt-1">
              Manage Piyu&apos;s female voice, notification permissions, approved memories, and privacy controls.
            </p>
          </div>
          {isSignedIn && profile && (
            <button
              type="button"
              onClick={() => void onUpdateProfile({ memoryEnabled: !profile.memoryEnabled })}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                profile.memoryEnabled
                  ? 'zoya-glow-btn text-white'
                  : 'bg-[#1D1730] border border-white/15 text-[#A49AB8]'
              }`}
            >
              {profile.memoryEnabled ? 'Memory Enabled' : 'Memory Paused'}
            </button>
          )}
        </div>

        {/* Voice & Notification Settings */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/[0.08]">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[#A49AB8]">
              Gemini Live Female Voice
            </label>
            <select
              value={profile?.voiceName || 'Zephyr'}
              disabled={!isSignedIn}
              onChange={async (e) => {
                await onUpdateProfile({ voiceName: e.target.value as VoicePreset });
                setNotice('Voice preset updated for your next live session.');
                setTimeout(() => setNotice(null), 2500);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-xl text-sm bg-[#090714] border border-white/10 text-white disabled:opacity-50"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id} — {v.note}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end justify-between gap-3 p-3.5 rounded-2xl bg-[#1D1730] border border-white/[0.08]">
            <div>
              <p className="text-xs font-semibold text-white">Reminder Notifications</p>
              <p className="text-xs text-[#A49AB8] mt-0.5 capitalize">{notificationPermission}</p>
            </div>
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={() => void onRequestNotificationPermission()}
                className="min-h-[38px] px-3.5 rounded-xl zoya-gradient text-white text-xs font-semibold"
              >
                Enable
              </button>
            )}
          </div>
        </div>

        {notice && <p className="text-xs text-emerald-400">{notice}</p>}

        {/* Personality, Background Companion & Floating Bubble Controls */}
        <div className="pt-5 border-t border-white/[0.08] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-white flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#C084FC]" />
                Personality &amp; Background Companion
              </h3>
              <p className="text-xs text-[#A49AB8] mt-0.5">
                {platform === 'android_native'
                  ? 'Android APK bridge detected. Foreground & overlay features require device permissions.'
                  : 'Running in web browser. Native minimized background & system overlays require the Android APK; the in-app bubble and browser alerts work here.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Personality Mode */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] space-y-2">
              <p className="text-xs font-semibold text-white">Piyu Personality Mode</p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['girlfriend', 'AI Girlfriend ❤️'],
                    ['assistant', 'Balanced Assistant'],
                  ] as Array<[PersonalityMode, string]>
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onUpdateCompanionSettings({ personalityMode: id });
                      showNotice(
                        id === 'girlfriend'
                          ? 'Piyu AI Girlfriend mode active ❤️'
                          : 'Balanced personal assistant mode active.'
                      );
                    }}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold transition-all ${
                      companionSettings.personalityMode === id
                        ? 'zoya-glow-btn text-white'
                        : 'bg-[#090714] border border-white/10 text-[#A49AB8] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-[#A49AB8]">
                Romantic, playful, caring Hindi/English/Hinglish tone while respecting boundaries and AI honesty.
              </p>
            </div>

            {/* Notification Tone & Daily Cap */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-[#C084FC]" />
                  Notification Personality
                </p>
                <span className="text-[10px] text-[#A49AB8]">
                  Max {companionSettings.maxDailyNotifications}/day
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['romantic', 'Romantic'],
                    ['friendly', 'Friendly'],
                    ['minimal', 'Minimal'],
                  ] as Array<[NotificationTone, string]>
                ).map(([tone, label]) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => onUpdateCompanionSettings({ notificationTone: tone })}
                    className={`min-h-[36px] px-2 rounded-xl text-[11px] font-semibold transition-colors ${
                      companionSettings.notificationTone === tone
                        ? 'zoya-gradient text-white'
                        : 'bg-[#090714] border border-white/10 text-[#A49AB8] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={1}
                max={15}
                value={companionSettings.maxDailyNotifications}
                onChange={(e) =>
                  onUpdateCompanionSettings({ maxDailyNotifications: Number(e.target.value) })
                }
                aria-label="Maximum notifications per day"
                className="w-full accent-[#A855F7]"
              />
            </div>

            {/* Background Companion Toggle */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">Background Companion Mode</p>
                <p className="text-[11px] text-[#A49AB8] mt-0.5">
                  {platform === 'android_native'
                    ? 'Uses Android foreground service notification with Pause/Resume/Stop.'
                    : 'Saves session state locally; minimized voice needs Android APK.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !companionSettings.backgroundCompanionEnabled;
                  onUpdateCompanionSettings({ backgroundCompanionEnabled: next });
                  const status = syncNativeBackgroundCompanion(next);
                  showNotice(status.message);
                }}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                  companionSettings.backgroundCompanionEnabled
                    ? 'zoya-glow-btn text-white'
                    : 'bg-[#090714] border border-white/15 text-[#A49AB8]'
                }`}
              >
                {companionSettings.backgroundCompanionEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {/* Floating Bubble Toggle */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] flex flex-col gap-2">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-[#C084FC]" />
                    Floating Piyu Bubble
                  </p>
                  <p className="text-[11px] text-[#A49AB8] mt-0.5">
                    {platform === 'android_native'
                      ? hasOverlayPermission()
                        ? 'Overlay permission granted.'
                        : 'Requires "Display over other apps" permission.'
                      : 'Draggable in-app bubble (use notifications on web).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !companionSettings.floatingBubbleEnabled;
                    onUpdateCompanionSettings({ floatingBubbleEnabled: next });
                    const status = syncNativeFloatingBubble(next);
                    showNotice(status.message);
                  }}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                    companionSettings.floatingBubbleEnabled
                      ? 'zoya-glow-btn text-white'
                      : 'bg-[#090714] border border-white/15 text-[#A49AB8]'
                  }`}
                >
                  {companionSettings.floatingBubbleEnabled ? 'On' : 'Off'}
                </button>
              </div>
              {platform === 'android_native' && !hasOverlayPermission() && (
                <button
                  type="button"
                  onClick={() => {
                    const res = requestNativeOverlayPermission();
                    showNotice(res.message);
                  }}
                  className="self-start min-h-[32px] px-3 rounded-lg bg-[#090714] border border-[#A855F7]/40 text-[11px] text-[#E9D5FF]"
                >
                  Grant Overlay Permission
                </button>
              )}
            </div>

            {/* Task Notification Toggle */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-white">Task &amp; Reminder Alerts</p>
                <p className="text-[11px] text-[#A49AB8] mt-0.5">
                  Gentle Piyu-style reminders when tasks or reminders are due.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !companionSettings.reminderNotificationsEnabled;
                  onUpdateCompanionSettings({
                    reminderNotificationsEnabled: next,
                    taskNotificationsEnabled: next,
                  });
                }}
                className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                  companionSettings.reminderNotificationsEnabled
                    ? 'zoya-glow-btn text-white'
                    : 'bg-[#090714] border border-white/15 text-[#A49AB8]'
                }`}
              >
                {companionSettings.reminderNotificationsEnabled ? 'On' : 'Off'}
              </button>
            </div>

            {/* Mic Permission & Voice Session Controls */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Mic className="w-3.5 h-3.5 text-[#C084FC]" />
                    Voice &amp; Mic Privacy
                  </p>
                  <p className="text-[11px] text-[#A49AB8] capitalize mt-0.5">
                    Mic: {micPermission} · Session:{' '}
                    {isLiveActive ? (voicePaused ? 'Paused' : liveState) : 'Stopped'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onCheckMicPermission()}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-[#E9D5FF]"
                >
                  Check Mic
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {!isLiveActive ? (
                  <button
                    type="button"
                    onClick={onStartVoice}
                    className="min-h-[34px] px-3 rounded-xl zoya-gradient text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    Start Voice
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onToggleVoicePause}
                      className="min-h-[34px] px-3 rounded-xl bg-[#090714] border border-[#A855F7]/40 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {voicePaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-[#C084FC]" />}
                      {voicePaused ? 'Resume' : 'Pause'}
                    </button>
                    <button
                      type="button"
                      onClick={onStopVoice}
                      className="min-h-[34px] px-3 rounded-xl bg-rose-600/90 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Stop Mic
                    </button>
                  </>
                )}
              </div>
              <p className="text-[10px] text-[#A49AB8]/85">
                No always-on wake word or hidden background listening. Mic stops completely when ended.
              </p>
            </div>

            {/* Daily Wake-Up Greeting */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white">Daily Wake-Up Greeting</p>
                  <p className="text-[11px] text-[#A49AB8] mt-0.5">
                    &ldquo;Good morning! Uth jao sleepyhead ☀️&rdquo;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !companionSettings.wakeUpEnabled;
                    onUpdateCompanionSettings({ wakeUpEnabled: next });
                    const res = syncWakeUpGreeting(next, companionSettings.wakeUpTime);
                    showNotice(res.message);
                  }}
                  className={`min-h-[34px] px-3.5 rounded-xl text-xs font-semibold shrink-0 ${
                    companionSettings.wakeUpEnabled
                      ? 'zoya-glow-btn text-white'
                      : 'bg-[#090714] border border-white/15 text-[#A49AB8]'
                  }`}
                >
                  {companionSettings.wakeUpEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <input
                type="time"
                value={companionSettings.wakeUpTime}
                aria-label="Wake-up greeting time"
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateCompanionSettings({ wakeUpTime: val });
                  if (companionSettings.wakeUpEnabled) {
                    const res = syncWakeUpGreeting(true, val);
                    showNotice(res.message);
                  }
                }}
                className="min-h-[36px] px-3 rounded-xl bg-[#090714] border border-white/10 text-xs text-white"
              />
            </div>

            {/* Android Phone Assistance: Caller Announce, Notification Reader & Battery */}
            <div className="p-4 rounded-2xl bg-[#1D1730] border border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-white">Android Phone Assistance</p>
                  <p className="text-[11px] text-[#A49AB8] mt-0.5">
                    Opt-in caller names, notification reading, and battery-aware controls.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !companionSettings.callerAnnouncementEnabled;
                    onUpdateCompanionSettings({ callerAnnouncementEnabled: next });
                    const res = syncCallerAnnouncement(next);
                    showNotice(res.message);
                  }}
                  className={`min-h-[34px] px-3 rounded-xl text-[11px] font-semibold shrink-0 ${
                    companionSettings.callerAnnouncementEnabled
                      ? 'zoya-glow-btn text-white'
                      : 'bg-[#090714] border border-white/15 text-[#A49AB8]'
                  }`}
                >
                  Caller {companionSettings.callerAnnouncementEnabled ? 'On' : 'Off'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    const bat = await getBatteryStatus();
                    showNotice(bat.message);
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-[#E9D5FF]"
                >
                  Check Battery %
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = openNotificationListenerSettings();
                    showNotice(res.message);
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-[#E9D5FF]"
                >
                  Notification Access
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = openBatteryOptimizationSettings();
                    showNotice(res.message);
                  }}
                  className="min-h-[32px] px-2.5 rounded-lg bg-[#090714] border border-white/10 text-[11px] text-[#E9D5FF]"
                >
                  Battery Optimization
                </button>
              </div>
            </div>
          </div>
        </div>

        {!isSignedIn ? (
          <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#A49AB8]">
              Sign in with Google to customize voice presets and manage saved memories.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="min-h-[44px] px-5 rounded-xl zoya-glow-btn text-white text-sm font-semibold whitespace-nowrap"
            >
              Sign in with Google
            </button>
          </div>
        ) : (
          <div className="space-y-5 pt-4 border-t border-white/[0.08]">
            <h3 className="text-base font-semibold text-white">Saved Memories</h3>

            <form
              className="grid grid-cols-1 md:grid-cols-12 gap-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newContent.trim()) return;
                await onAddMemory(newContent.trim(), newCategory);
                setNewContent('');
              }}
            >
              <input
                type="text"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                required
                placeholder="Add a memory, e.g. I prefer short Hinglish replies"
                className="md:col-span-7 min-h-[44px] px-4 rounded-xl text-sm bg-[#090714] border border-white/10 text-white placeholder:text-[#A49AB8]/70"
              />
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
                aria-label="Memory category"
                className="md:col-span-3 min-h-[44px] px-3 rounded-xl text-sm bg-[#090714] border border-white/10 text-white"
              >
                <option value="preference">Preference</option>
                <option value="routine">Routine</option>
                <option value="goal">Goal</option>
                <option value="creator">Creator</option>
                <option value="personal">Personal</option>
              </select>
              <button
                type="submit"
                className="md:col-span-2 min-h-[44px] rounded-xl zoya-glow-btn text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </form>

            {memories.length === 0 ? (
              <p className="text-sm text-[#A49AB8]">
                No memories saved yet. Piyu never stores sensitive data without your approval.
              </p>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {memories.map((mem) => (
                  <li key={mem.id} className="py-3.5 flex items-start justify-between gap-4">
                    {editingId === mem.id ? (
                      <form
                        className="flex-1 flex gap-2"
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!editContent.trim()) return;
                          await onUpdateMemory(mem.id, { content: editContent.trim() });
                          setEditingId(null);
                        }}
                      >
                        <input
                          type="text"
                          value={editContent}
                          onChange={(e) => setEditContent(e.target.value)}
                          className="flex-1 min-h-[40px] px-3 rounded-xl text-sm bg-[#090714] border border-white/15 text-white"
                        />
                        <button type="submit" className="min-h-[40px] px-3 rounded-xl zoya-gradient text-white text-xs font-semibold">
                          Save
                        </button>
                        <button type="button" onClick={() => setEditingId(null)} className="min-h-[40px] px-3 rounded-xl border border-white/15 text-xs text-white">
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 space-y-1">
                          <p className={`text-sm ${mem.active ? 'text-white' : 'text-[#A49AB8] line-through'}`}>
                            {mem.content}
                          </p>
                          <p className="text-xs text-[#A49AB8]">
                            {mem.category} · {mem.active ? 'Active' : 'Paused'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onUpdateMemory(mem.id, { active: !mem.active })}
                            className="min-h-[36px] px-2.5 rounded-lg text-xs border border-white/12 text-white/90"
                          >
                            {mem.active ? 'Pause' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(mem.id);
                              setEditContent(mem.content);
                            }}
                            aria-label="Edit memory"
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onDeleteMemory(mem.id)}
                            aria-label="Delete memory"
                            className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#A49AB8] hover:text-rose-300 hover:bg-white/10"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-[#A49AB8]">
                <ShieldCheck className="w-4 h-4 text-[#C084FC] shrink-0" />
                <span>Delete all saved memories, notes, tasks, reminders, and history.</span>
              </div>
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[40px] px-4 rounded-xl border border-rose-500/40 text-rose-300 text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
                >
                  Delete All Data
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={clearing}
                    onClick={async () => {
                      setClearing(true);
                      await onClearAllData();
                      setClearing(false);
                      setConfirmClear(false);
                      setNotice('All saved personal data has been deleted.');
                    }}
                    className="min-h-[40px] px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    {clearing ? 'Deleting…' : 'Confirm Delete'}
                  </button>
                  <button type="button" onClick={() => setConfirmClear(false)} className="min-h-[40px] px-3 rounded-xl border border-white/15 text-xs text-white">
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
