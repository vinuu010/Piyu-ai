import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Bell,
  CheckSquare,
  Film,
  Globe,
  Heart,
  History,
  Home,
  MessageCircle,
  Mic,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Phone,
  Settings,
  User as UserIcon,
  Video,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  addMemory,
  addNote,
  addReminder,
  addTask,
  clearAllUserData,
  clearMessages,
  deleteMemory,
  deleteNote,
  deleteReminder,
  deleteTask,
  getOrCreateProfile,
  listMemories,
  listMessages,
  listNotes,
  listReminders,
  listTasks,
  saveMessage,
  toggleTask,
  updateMemory,
  updateNote,
  updateProfilePreferences,
  updateReminderStatus,
  type SavedMessageRecord,
} from './lib/zoyaStore';
import {
  callContact,
  getBatteryStatus,
  getPermittedNotifications,
  makeCall,
  notifyNativeVoiceState,
  openApp,
  openUrl,
  openWhatsApp,
  scheduleNativeReminderIfAvailable,
} from './lib/deviceBridge';
import {
  buildRelationshipMemoryLines,
  canSendNotification,
  clearLocalSessionMessages,
  formatGreetingNotification,
  formatReminderNotification,
  formatTaskNotification,
  loadCompanionSettings,
  loadLocalSessionMessages,
  recordNotificationSent,
  saveCompanionSettings,
  saveLocalSessionMessages,
  type CompanionSettings,
} from './lib/companionSettings';
import { GeminiLiveAudioEngine } from './lib/audioLive';
import type {
  AppScreen,
  ChatMessage,
  DeviceActionResult,
  ImageAttachment,
  LiveSessionState,
  MemoryCategory,
  MemoryItem,
  NoteItem,
  ReminderItem,
  TaskItem,
  UserProfile,
} from './types';
import { HomeView } from './components/HomeView';
import { ChatView } from './components/ChatView';
import { VoiceModeView } from './components/VoiceModeView';
import { HistoryView } from './components/HistoryView';
import { ResearchView } from './components/ResearchView';
import { CreatorStudioView } from './components/CreatorStudioView';
import { DailyView } from './components/DailyView';
import { MemoryDeviceView } from './components/MemoryDeviceView';
import { ProfileView } from './components/ProfileView';
import { AuthScreen } from './components/AuthScreen';
import { FloatingBubble } from './components/FloatingBubble';
import { GirlfriendModeView } from './components/GirlfriendModeView';
import { ModeSwitcher } from './components/ModeSwitcher';

const MOBILE_NAV: Array<{ screen: AppScreen; label: string; icon: typeof Home }> = [
  { screen: 'home', label: 'Home', icon: Home },
  { screen: 'girlfriend', label: 'Piyu', icon: Heart },
  { screen: 'voice', label: 'Voice', icon: Mic },
  { screen: 'chat', label: 'Chat', icon: MessageCircle },
  { screen: 'settings', label: 'Settings', icon: Settings },
];

const SIDEBAR_PRIMARY: Array<{ screen: AppScreen; label: string; icon: typeof Home }> = [
  { screen: 'home', label: 'Home', icon: Home },
  { screen: 'girlfriend', label: 'Girlfriend Mode', icon: Heart },
  { screen: 'chat', label: 'AI Chat', icon: MessageCircle },
  { screen: 'voice', label: 'Voice Mode', icon: Mic },
  { screen: 'history', label: 'History', icon: History },
];

const SIDEBAR_TOOLS: Array<{ screen: AppScreen; label: string; icon: typeof Home }> = [
  { screen: 'search', label: 'Internet Search', icon: Globe },
  { screen: 'youtube', label: 'YouTube', icon: Video },
  { screen: 'instagram', label: 'Instagram', icon: Film },
  { screen: 'notes', label: 'Notes', icon: NotebookPen },
  { screen: 'tasks', label: 'Tasks', icon: CheckSquare },
  { screen: 'reminders', label: 'Reminders', icon: Bell },
  { screen: 'phone', label: 'Phone Assistant', icon: Phone },
];

export default function App() {
  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadLocalSessionMessages<ChatMessage>()
  );
  const [savedHistory, setSavedHistory] = useState<SavedMessageRecord[]>([]);
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);

  const [companionSettings, setCompanionSettings] = useState<CompanionSettings>(() =>
    loadCompanionSettings(null)
  );
  const [micPermission, setMicPermission] = useState<PermissionState | 'unknown'>('unknown');

  const [latestAction, setLatestAction] = useState<DeviceActionResult | null>(null);
  const [actionLog, setActionLog] = useState<DeviceActionResult[]>([]);
  const [sendingText, setSendingText] = useState(false);

  // Lifted Gemini Live Voice Engine State (survives screen switches!)
  const [liveState, setLiveState] = useState<LiveSessionState>('idle');
  const [liveError, setLiveError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [voicePaused, setVoicePaused] = useState(false);
  const [orbScale, setOrbScale] = useState(1);
  const [liveUserDraft, setLiveUserDraft] = useState('');
  const [liveZoyaDraft, setLiveZoyaDraft] = useState('');
  const [lastUserText, setLastUserText] = useState('');
  const [lastZoyaText, setLastZoyaText] = useState('');

  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const wsRef = useRef<WebSocket | null>(null);
  const audioRef = useRef<GeminiLiveAudioEngine | null>(null);
  const rafRef = useRef<number | null>(null);
  const userDraftRef = useRef('');
  const zoyaDraftRef = useRef('');
  const mutedRef = useRef(false);
  const voicePausedRef = useRef(false);
  const triggeredIdsRef = useRef<Set<string>>(new Set());

  // Lock deep-purple dark aesthetic on <html>
  useEffect(() => {
    document.documentElement.classList.add('dark');
  }, []);

  // Persist local session conversation so returning to the app restores context cleanly
  useEffect(() => {
    saveLocalSessionMessages(messages);
  }, [messages]);

  useEffect(() => {
    mutedRef.current = muted;
    audioRef.current?.setMuted(muted || voicePaused);
  }, [muted, voicePaused]);

  useEffect(() => {
    voicePausedRef.current = voicePaused;
    audioRef.current?.setMuted(muted || voicePaused);
  }, [voicePaused, muted]);

  useEffect(() => {
    audioRef.current?.setVoiceTuning(
      companionSettings.voiceSpeed,
      companionSettings.voicePitchCents
    );
  }, [companionSettings.voiceSpeed, companionSettings.voicePitchCents]);

  const checkMicPermission = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
      setMicPermission('unknown');
      return;
    }
    try {
      const status = await navigator.permissions.query({
        name: 'microphone' as PermissionName,
      });
      setMicPermission(status.state);
    } catch {
      setMicPermission('unknown');
    }
  }, []);

  useEffect(() => {
    void checkMicPermission();
  }, [checkMicPermission]);

  const updateCompanionSettings = useCallback(
    (updates: Partial<CompanionSettings>) => {
      setCompanionSettings((prev) => {
        const next = { ...prev, ...updates };
        saveCompanionSettings(user?.uid, next);
        return next;
      });
    },
    [user?.uid]
  );

  // Auth listener & real Firestore hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setCompanionSettings(loadCompanionSettings(nextUser?.uid));
      setAuthReady(true);
      if (!nextUser) {
        setProfile(null);
        setMemories([]);
        setNotes([]);
        setTasks([]);
        setReminders([]);
        setSavedHistory([]);
        return;
      }
      try {
        const [loadedProfile, loadedMem, loadedNotes, loadedTasks, loadedRem, loadedMsgs] =
          await Promise.all([
            getOrCreateProfile(nextUser.uid, nextUser.displayName || 'Friend'),
            listMemories(nextUser.uid),
            listNotes(nextUser.uid),
            listTasks(nextUser.uid),
            listReminders(nextUser.uid),
            listMessages(nextUser.uid),
          ]);
        setProfile(loadedProfile);
        setMemories(loadedMem);
        setNotes(loadedNotes);
        setTasks(loadedTasks);
        setReminders(loadedRem);
        setSavedHistory(loadedMsgs);
        if (activeScreen === 'login' || activeScreen === 'signup') {
          setActiveScreen('home');
        }
      } catch (err) {
        console.error('Failed to load workspace:', err);
      }
    });
    return unsubscribe;
  }, []);

  // Live reminder notification timer (respects user tone & daily cap)
  useEffect(() => {
    if (!user || reminders.length === 0) return;
    const timer = window.setInterval(() => {
      if (!companionSettings.reminderNotificationsEnabled) return;
      const now = Date.now();
      reminders.forEach((rem) => {
        if (rem.status !== 'scheduled' || triggeredIdsRef.current.has(rem.id)) return;
        const dueAt = new Date(rem.scheduledAt).getTime();
        if (Number.isNaN(dueAt) || dueAt > now) return;
        triggeredIdsRef.current.add(rem.id);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted' &&
          canSendNotification(companionSettings.maxDailyNotifications)
        ) {
          try {
            const copy = formatReminderNotification(
              rem.title,
              rem.notes,
              companionSettings.notificationTone
            );
            new Notification(copy.heading, {
              body: copy.body,
            });
            recordNotificationSent();
          } catch {
            // Restricted iframe
          }
        }
        void updateReminderStatus(user.uid, rem.id, 'triggered').then(() => {
          setReminders((prev) =>
            prev.map((r) => (r.id === rem.id ? { ...r, status: 'triggered' } : r))
          );
        });
      });
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [user, reminders, companionSettings]);

  // Respectful due-today task alert (fires at most once per task per session)
  useEffect(() => {
    if (
      !user ||
      tasks.length === 0 ||
      !companionSettings.taskNotificationsEnabled ||
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    ) {
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const dueTask = tasks.find(
      (t) =>
        !t.completed &&
        t.dueDate === today &&
        !triggeredIdsRef.current.has(`task_${t.id}`)
    );
    if (!dueTask || !canSendNotification(companionSettings.maxDailyNotifications)) return;
    triggeredIdsRef.current.add(`task_${dueTask.id}`);
    try {
      const copy = formatTaskNotification(
        dueTask.title,
        companionSettings.notificationTone
      );
      new Notification(copy.heading, { body: copy.body });
      recordNotificationSent();
    } catch {
      // Restricted iframe
    }
  }, [user, tasks, companionSettings]);

  // Daily scheduled greetings (Good Morning, Good Night, Daily Check-in, Birthday)
  const [greetingBanner, setGreetingBanner] = useState<{ heading: string; body: string } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const timeStr = `${hh}:${mm}`;
      const dateStr = now.toISOString().slice(0, 10);
      const mmdd = dateStr.slice(5);
      const nickname = companionSettings.relationship.nickname;
      const tone = companionSettings.notificationTone;

      const emitGreeting = (type: 'morning' | 'night' | 'checkin' | 'birthday') => {
        const key = `greet_${type}_${dateStr}`;
        if (triggeredIdsRef.current.has(key)) return;
        triggeredIdsRef.current.add(key);
        const copy = formatGreetingNotification(type, nickname, tone);
        setGreetingBanner(copy);
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted' &&
          canSendNotification(companionSettings.maxDailyNotifications)
        ) {
          try {
            new Notification(copy.heading, { body: copy.body });
            recordNotificationSent();
          } catch {
            // Restricted iframe
          }
        }
      };

      if (companionSettings.wakeUpEnabled && timeStr === companionSettings.wakeUpTime) {
        emitGreeting('morning');
      }
      if (companionSettings.goodNightEnabled && timeStr === companionSettings.goodNightTime) {
        emitGreeting('night');
      }
      if (companionSettings.dailyCheckInEnabled && timeStr === companionSettings.dailyCheckInTime) {
        emitGreeting('checkin');
      }
      if (
        companionSettings.birthdayWishEnabled &&
        companionSettings.relationship.birthday &&
        companionSettings.relationship.birthday.slice(5) === mmdd &&
        now.getHours() >= 8
      ) {
        emitGreeting('birthday');
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [
    companionSettings.wakeUpEnabled,
    companionSettings.wakeUpTime,
    companionSettings.goodNightEnabled,
    companionSettings.goodNightTime,
    companionSettings.dailyCheckInEnabled,
    companionSettings.dailyCheckInTime,
    companionSettings.birthdayWishEnabled,
    companionSettings.relationship.birthday,
    companionSettings.relationship.nickname,
    companionSettings.notificationTone,
    companionSettings.maxDailyNotifications,
  ]);

  // Forward Android foreground notification Resume/Pause/Stop taps into live voice session
  useEffect(() => {
    const handler = (e: Event) => {
      const action = (e as CustomEvent<string>).detail;
      if (action === 'pause') {
        setVoicePaused(true);
        audioRef.current?.interrupt();
      } else if (action === 'resume') {
        setVoicePaused(false);
      } else if (action === 'stop') {
        stopLiveSession();
      }
    };
    window.addEventListener('piyu-native-voice', handler);
    return () => window.removeEventListener('piyu-native-voice', handler);
  }, []);

  const activeMemories = useMemo(() => {
    const relLines = buildRelationshipMemoryLines(companionSettings.relationship);
    const savedLines =
      profile && !profile.memoryEnabled ? [] : memories.filter((m) => m.active).map((m) => m.content);
    return [...relLines, ...savedLines];
  }, [memories, profile, companionSettings.relationship]);

  const recordDeviceAction = useCallback((result: DeviceActionResult) => {
    setLatestAction(result);
    setActionLog((prev) => [result, ...prev.slice(0, 19)]);
  }, []);

  const runDeviceTool = useCallback(
    (name: string, args: Record<string, any>): DeviceActionResult | null => {
      let result: DeviceActionResult | null = null;
      if (name === 'openWhatsApp') {
        result = openWhatsApp(typeof args.message === 'string' ? args.message : '');
      } else if (name === 'openApp') {
        result = openApp(typeof args.appName === 'string' ? args.appName : '');
      } else if (name === 'openUrl') {
        result = openUrl(typeof args.url === 'string' ? args.url : '');
      } else if (name === 'makeCall') {
        result = makeCall(typeof args.phoneNumber === 'string' ? args.phoneNumber : '');
      } else if (name === 'callContact') {
        result = callContact(typeof args.contactName === 'string' ? args.contactName : '');
      }
      if (result) recordDeviceAction(result);
      return result;
    },
    [recordDeviceAction]
  );

  const appendMessage = useCallback(
    (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => {
      const entry: ChatMessage = {
        ...msg,
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev.slice(-80), entry]);
      if (msg.role === 'user') setLastUserText(msg.text);
      else setLastZoyaText(msg.text);

      if (user && profile?.memoryEnabled) {
        void saveMessage(user.uid, msg.role, msg.text, msg.source).then(() => {
          setSavedHistory((prev) => [
            {
              id: entry.id,
              ownerId: user.uid,
              role: msg.role,
              text: msg.text,
              source: msg.source,
            },
            ...prev.slice(0, 99),
          ]);
        });
      }
    },
    [user, profile]
  );

  const executeProductivityAction = useCallback(
    async (name: string, args: Record<string, any>): Promise<{ ok: boolean; message: string }> => {
      if (name === 'getBatteryLevel') {
        const status = await getBatteryStatus();
        return { ok: status.ok, message: status.message };
      }
      if (name === 'readNotifications') {
        const res = getPermittedNotifications();
        if (!res.ok) return { ok: false, message: res.message };
        if (res.notifications.length === 0) {
          return { ok: true, message: 'No unread message notifications right now.' };
        }
        const summary = res.notifications
          .slice(0, 5)
          .map((n) => `${n.app}: ${n.title ? `${n.title} — ` : ''}${n.text}`)
          .join(' | ');
        return { ok: true, message: summary };
      }
      if (name === 'getTodayTasks') {
        if (!user) {
          return { ok: false, message: 'Please sign in with Google first to view your saved tasks.' };
        }
        const today = new Date().toISOString().slice(0, 10);
        const pending = tasks.filter((t) => !t.completed);
        if (pending.length === 0) {
          return { ok: true, message: 'You have no pending tasks right now! Nice job.' };
        }
        const dueToday = pending.filter((t) => t.dueDate === today);
        const list = (dueToday.length > 0 ? dueToday : pending.slice(0, 6))
          .map((t) => `• ${t.title}${t.dueDate ? ` (due ${t.dueDate})` : ''}`)
          .join('\n');
        return {
          ok: true,
          message:
            dueToday.length > 0
              ? `Today's tasks (${dueToday.length}):\n${list}`
              : `Pending tasks (${pending.length}):\n${list}`,
        };
      }

      if (!user) {
        return {
          ok: false,
          message: 'Please sign in with Google first to save notes, tasks, reminders, or memories privately.',
        };
      }
      try {
        if (name === 'createNote') {
          const item = await addNote(user.uid, String(args.title || 'Note'), String(args.body || ''));
          setNotes((prev) => [item, ...prev]);
          return { ok: true, message: `Saved note "${item.title}".` };
        }
        if (name === 'createTask') {
          const prio =
            args.priority === 'low' || args.priority === 'high' ? args.priority : 'medium';
          const item = await addTask(
            user.uid,
            String(args.title || 'Task'),
            prio,
            typeof args.dueDate === 'string' ? args.dueDate : ''
          );
          setTasks((prev) => [item, ...prev]);
          return { ok: true, message: `Added task "${item.title}".` };
        }
        if (name === 'createReminder') {
          const scheduled =
            typeof args.scheduledAt === 'string' && !Number.isNaN(new Date(args.scheduledAt).getTime())
              ? new Date(args.scheduledAt).toISOString()
              : new Date(Date.now() + 30 * 60 * 1000).toISOString();
          const item = await addReminder(
            user.uid,
            String(args.title || 'Reminder'),
            scheduled,
            typeof args.notes === 'string' ? args.notes : ''
          );
          const copy = formatReminderNotification(
            item.title,
            item.notes,
            companionSettings.notificationTone
          );
          scheduleNativeReminderIfAvailable(item.id, copy.heading, copy.body, item.scheduledAt);
          setReminders((prev) => [item, ...prev]);
          return {
            ok: true,
            message:
              notificationPermission === 'granted'
                ? `Scheduled reminder "${item.title}" with notifications armed.`
                : `Saved reminder "${item.title}". Enable alerts or export .ics for OS-level alarms.`,
          };
        }
        if (name === 'saveMemory') {
          if (profile && !profile.memoryEnabled) {
            return { ok: false, message: 'Memory is paused in Settings.' };
          }
          const allowed: MemoryCategory[] = ['preference', 'routine', 'goal', 'creator', 'personal'];
          const cat = allowed.includes(args.category) ? args.category : 'preference';
          const item = await addMemory(user.uid, String(args.content || ''), cat);
          setMemories((prev) => [item, ...prev]);
          return { ok: true, message: `Remembered: "${item.content}".` };
        }
        return { ok: false, message: `Unsupported action: ${name}` };
      } catch (err) {
        return { ok: false, message: err instanceof Error ? err.message : 'Action failed.' };
      }
    },
    [user, profile, notificationPermission, tasks, companionSettings.notificationTone]
  );

  function flushDrafts() {
    const u = userDraftRef.current.trim();
    if (u) {
      appendMessage({ role: 'user', text: u, source: 'voice' });
      userDraftRef.current = '';
      setLiveUserDraft('');
    }
    const z = zoyaDraftRef.current.trim();
    if (z) {
      appendMessage({ role: 'assistant', text: z, source: 'voice' });
      zoyaDraftRef.current = '';
      setLiveZoyaDraft('');
    }
  }

  function stopLiveSession() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // Ignore teardown errors
      }
      wsRef.current = null;
    }
    audioRef.current?.stop();
    audioRef.current = null;
    notifyNativeVoiceState('stop');
    flushDrafts();
    setOrbScale(1);
    setMuted(false);
    setVoicePaused(false);
    setLiveState('idle');
  }

  function toggleVoicePause() {
    setVoicePaused((prev) => {
      const next = !prev;
      if (next) {
        audioRef.current?.interrupt();
        notifyNativeVoiceState('pause');
      } else {
        notifyNativeVoiceState('resume');
      }
      return next;
    });
  }

  // Expose Resume / Pause / Stop notification controls via Media Session API where supported
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const isActive =
      liveState === 'listening' || liveState === 'thinking' || liveState === 'speaking';
    if (!isActive) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch {
        // Ignore
      }
      return;
    }
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: voicePaused ? 'Piyu — Voice Paused' : 'Talking with Piyu 💜',
        artist: 'PIYU AI Companion',
        album: 'Gemini Live',
      });
      navigator.mediaSession.playbackState = voicePaused ? 'paused' : 'playing';
      navigator.mediaSession.setActionHandler('pause', () => {
        setVoicePaused(true);
        audioRef.current?.interrupt();
        notifyNativeVoiceState('pause');
      });
      navigator.mediaSession.setActionHandler('play', () => {
        setVoicePaused(false);
        notifyNativeVoiceState('resume');
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        stopLiveSession();
      });
    } catch {
      // Unsupported action handler
    }
  }, [liveState, voicePaused]);

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, []);

  async function startLiveSession() {
    if (
      liveState === 'connecting' ||
      liveState === 'listening' ||
      liveState === 'thinking' ||
      liveState === 'speaking'
    ) {
      return;
    }
    setLiveError(null);
    setLiveState('connecting');

    const engine = new GeminiLiveAudioEngine();
    engine.setVoiceTuning(companionSettings.voiceSpeed, companionSettings.voicePitchCents);
    audioRef.current = engine;

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/live`);
      wsRef.current = ws;

      await engine.startMic((base64Pcm) => {
        if (
          ws.readyState === WebSocket.OPEN &&
          !mutedRef.current &&
          !voicePausedRef.current
        ) {
          ws.send(JSON.stringify({ type: 'audio', audio: base64Pcm }));
        }
      });
      void checkMicPermission();

      const animateLevel = () => {
        if (!audioRef.current) return;
        const { mic, output } = audioRef.current.getLevels();
        const peak = Math.max(mic * 0.72, output);
        setOrbScale(1 + peak * 0.13);
        if (audioRef.current.isSpeaking()) {
          setLiveState((prev) =>
            prev === 'listening' || prev === 'thinking' || prev === 'speaking'
              ? 'speaking'
              : prev
          );
        } else {
          setLiveState((prev) => (prev === 'speaking' ? 'listening' : prev));
        }
        rafRef.current = requestAnimationFrame(animateLevel);
      };
      rafRef.current = requestAnimationFrame(animateLevel);

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            voiceName: profile?.voiceName || 'Zephyr',
            userName:
              companionSettings.relationship.nickname.trim() ||
              profile?.displayName ||
              user?.displayName ||
              '',
            memories: activeMemories,
            personalityMode: companionSettings.personalityMode,
          })
        );
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'ready') {
            setVoicePaused(false);
            setLiveState('listening');
            notifyNativeVoiceState('start', 'Mic active — talking with Piyu');
            return;
          }

          if (msg.type === 'audio' && typeof msg.audio === 'string') {
            engine.playChunk(msg.audio);
            return;
          }

          if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
            userDraftRef.current += msg.text;
            setLiveUserDraft(userDraftRef.current);
            setLastUserText(userDraftRef.current);
            return;
          }

          if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
            if (userDraftRef.current.trim()) {
              appendMessage({
                role: 'user',
                text: userDraftRef.current.trim(),
                source: 'voice',
              });
              userDraftRef.current = '';
              setLiveUserDraft('');
            }
            zoyaDraftRef.current += msg.text;
            setLiveZoyaDraft(zoyaDraftRef.current);
            setLastZoyaText(zoyaDraftRef.current);
            return;
          }

          if (msg.type === 'toolActivity') {
            setLiveState('thinking');
            return;
          }

          if (msg.type === 'interrupted') {
            engine.interrupt();
            flushDrafts();
            setLiveState('listening');
            return;
          }

          if (msg.type === 'turnComplete') {
            flushDrafts();
            return;
          }

          if (msg.type === 'searchSources' && Array.isArray(msg.sources) && msg.sources.length > 0) {
            appendMessage({
              role: 'assistant',
              text: `Grounded sources for "${msg.query || 'your search'}"`,
              source: 'voice',
              sources: msg.sources,
            });
            return;
          }

          if (msg.type === 'toolCall' && msg.id && msg.name) {
            const name = String(msg.name);
            const args = (msg.args && typeof msg.args === 'object' ? msg.args : {}) as Record<string, any>;
            setLiveState('thinking');

            const deviceResult = runDeviceTool(name, args);
            if (deviceResult) {
              ws.send(
                JSON.stringify({
                  type: 'toolResponse',
                  id: msg.id,
                  name,
                  response: {
                    ok: deviceResult.ok,
                    status: deviceResult.status,
                    message: deviceResult.message,
                    platform: deviceResult.platform,
                    matches: deviceResult.matches,
                  },
                })
              );
              return;
            }

            const prodResult = await executeProductivityAction(name, args);
            ws.send(
              JSON.stringify({
                type: 'toolResponse',
                id: msg.id,
                name,
                response: prodResult,
              })
            );
            return;
          }

          if (msg.type === 'error') {
            setLiveError(msg.message || 'Voice session error.');
            setLiveState('error');
            return;
          }

          if (msg.type === 'closed') {
            setLiveState((prev) => (prev === 'error' ? 'error' : 'idle'));
          }
        } catch {
          // Ignore malformed event
        }
      };

      ws.onerror = () => {
        setLiveError('Unable to reach the Gemini Live voice server.');
        setLiveState('error');
      };

      ws.onclose = () => {
        if (rafRef.current !== null) {
          cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        audioRef.current?.stop();
        audioRef.current = null;
        flushDrafts();
        setLiveState((prev) => (prev === 'error' ? 'error' : 'idle'));
        setOrbScale(1);
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.name === 'NotAllowedError'
            ? 'Microphone permission was denied. Please enable mic access in your browser.'
            : err.message
          : 'Could not start voice session.';
      setLiveError(msg);
      stopLiveSession();
      setLiveState('error');
    }
  }

  function interruptSpeech() {
    audioRef.current?.interrupt();
    flushDrafts();
    setLiveState('listening');
  }

  async function sendChatMessage(
    text: string,
    attachment?: ImageAttachment | null,
    overrideMode?: 'girlfriend' | 'assistant'
  ) {
    if ((!text.trim() && !attachment) || sendingText) return;
    const effectiveMode = overrideMode || companionSettings.personalityMode;
    appendMessage({
      role: 'user',
      text: text.trim() || `Attached image: ${attachment?.name || 'photo'}`,
      source: 'text',
      attachmentPreviewUrl: attachment?.previewUrl,
      attachmentName: attachment?.name,
    });

    // Forward plain text directly to open Gemini Live voice session if connected
    if (
      !attachment &&
      wsRef.current &&
      wsRef.current.readyState === WebSocket.OPEN &&
      (liveState === 'listening' || liveState === 'speaking')
    ) {
      wsRef.current.send(JSON.stringify({ type: 'text', text: text.trim() }));
      return;
    }

    setSendingText(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text.trim(),
          attachment: attachment
            ? { mimeType: attachment.mimeType, data: attachment.data }
            : undefined,
          history: messages.slice(-10).map((m) => ({ role: m.role, text: m.text })),
          memories: activeMemories,
          userName:
            companionSettings.relationship.nickname.trim() ||
            profile?.displayName ||
            user?.displayName ||
            '',
          personalityMode: effectiveMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reach Piyu.');

      const summaries: string[] = [];
      for (const call of data.toolCalls ?? []) {
        const deviceResult = runDeviceTool(call.name, call.args || {});
        if (deviceResult) {
          summaries.push(deviceResult.message);
        } else {
          const prodResult = await executeProductivityAction(call.name, call.args || {});
          summaries.push(prodResult.message);
        }
      }

      appendMessage({
        role: 'assistant',
        text: data.reply?.trim() || summaries.join(' ') || 'Done! What else can I help with?',
        source: 'text',
        sources: Array.isArray(data.sources) ? data.sources : undefined,
      });
    } catch (err) {
      appendMessage({
        role: 'assistant',
        text: err instanceof Error ? err.message : 'Something went wrong while replying.',
        source: 'text',
      });
    } finally {
      setSendingText(false);
    }
  }

  async function regenerateResponse(assistantMessageIndex: number) {
    if (sendingText) return;
    // Find the preceding user message
    const prior = messages.slice(0, assistantMessageIndex);
    const lastUser = [...prior].reverse().find((m) => m.role === 'user');
    if (!lastUser) return;

    setSendingText(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: lastUser.text,
          history: prior
            .slice(0, Math.max(0, prior.length - 1))
            .slice(-10)
            .map((m) => ({ role: m.role, text: m.text })),
          memories: activeMemories,
          userName: profile?.displayName || user?.displayName || '',
          personalityMode: companionSettings.personalityMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not regenerate response.');

      const newText = data.reply?.trim() || 'Could not generate a fresh reply.';
      setMessages((prev) =>
        prev.map((m, i) =>
          i === assistantMessageIndex
            ? {
                ...m,
                text: newText,
                sources: Array.isArray(data.sources) ? data.sources : undefined,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              }
            : m
        )
      );
    } catch (err) {
      appendMessage({
        role: 'assistant',
        text: err instanceof Error ? err.message : 'Regeneration failed.',
        source: 'text',
      });
    } finally {
      setSendingText(false);
    }
  }

  const handleGoogleSignIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in was cancelled.');
    }
  }, []);

  const handleRequestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationPermission('unsupported');
      return;
    }
    const perm = await Notification.requestPermission();
    setNotificationPermission(perm);
  }, []);

  const handleTestDeviceAction = useCallback(
    (action: 'whatsapp' | 'youtube' | 'instagram' | 'contact' | 'settings') => {
      let res: DeviceActionResult;
      if (action === 'whatsapp') res = openWhatsApp();
      else if (action === 'youtube') res = openApp('YouTube');
      else if (action === 'instagram') res = openApp('Instagram');
      else if (action === 'contact') res = callContact('Mom');
      else res = openApp('Settings');
      recordDeviceAction(res);
      setActiveScreen('home');
    },
    [recordDeviceAction]
  );

  const isOnlineDotActive = liveState === 'listening' || liveState === 'speaking' || liveState === 'thinking';

  return (
    <div className="min-h-screen bg-[#090714] text-white flex overflow-x-hidden">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-white/[0.08] bg-[#151027]/95 backdrop-blur-md sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'w-20 p-3' : 'w-64 p-5'
        }`}
      >
        <div className={`flex items-center mb-7 ${sidebarCollapsed ? 'justify-center' : 'justify-between px-1'}`}>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setActiveScreen('home')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-8 h-8 rounded-full overflow-hidden border border-[#A855F7]/50 shrink-0">
                <img
                  src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
                  alt="PIYU AI"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_35%]"
                />
              </div>
              <div className="min-w-0">
                <span className="font-display text-base font-bold tracking-tight text-white block leading-none">
                  PIYU AI
                </span>
                <span className="text-[10px] text-[#A49AB8] block mt-1 whitespace-nowrap">
                  Your Smart Companion
                </span>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#A49AB8] hover:text-white hover:bg-white/10"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto space-y-5">
          <div className="space-y-1">
            {SIDEBAR_PRIMARY.map(({ screen, label, icon: Icon }) => {
              const active = activeScreen === screen;
              return (
                <button
                  key={screen}
                  type="button"
                  onClick={() => setActiveScreen(screen)}
                  title={label}
                  className={`w-full min-h-[42px] rounded-xl flex items-center gap-3 text-sm font-medium transition-all whitespace-nowrap ${
                    sidebarCollapsed ? 'justify-center px-0' : 'px-3.5'
                  } ${
                    active
                      ? 'zoya-glow-btn text-white'
                      : 'text-[#A49AB8] hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span>{label}</span>}
                </button>
              );
            })}
          </div>

          <div className="pt-4 border-t border-white/[0.08] space-y-1">
            {!sidebarCollapsed && (
              <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A49AB8]/70">
                Assistants
              </p>
            )}
            {SIDEBAR_TOOLS.map(({ screen, label, icon: Icon }) => {
              const active = activeScreen === screen;
              return (
                <button
                  key={screen}
                  type="button"
                  onClick={() => setActiveScreen(screen)}
                  title={label}
                  className={`w-full min-h-[40px] rounded-xl flex items-center gap-3 text-xs font-medium transition-all whitespace-nowrap ${
                    sidebarCollapsed ? 'justify-center px-0' : 'px-3.5'
                  } ${
                    active
                      ? 'bg-[#A855F7]/20 text-[#E9D5FF] border border-[#A855F7]/35'
                      : 'text-[#A49AB8] hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {!sidebarCollapsed && <span>{label}</span>}
                </button>
              );
            })}
          </div>
        </nav>

        <div className="pt-4 border-t border-white/[0.08] space-y-1.5">
          <button
            type="button"
            onClick={() => setActiveScreen('settings')}
            title="Settings"
            className={`w-full min-h-[40px] rounded-xl flex items-center gap-3 text-xs font-medium transition-colors ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-3.5'
            } ${
              activeScreen === 'settings'
                ? 'bg-[#A855F7]/20 text-white'
                : 'text-[#A49AB8] hover:text-white hover:bg-white/[0.05]'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Settings</span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveScreen(user ? 'profile' : 'login')}
            title={user ? 'Profile' : 'Sign in'}
            className={`w-full min-h-[44px] rounded-xl bg-[#1D1730] border border-white/[0.08] flex items-center gap-2.5 hover:border-[#A855F7]/45 transition-colors ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-3'
            }`}
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt="Profile"
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="w-7 h-7 rounded-full zoya-gradient flex items-center justify-center text-white shrink-0">
                <UserIcon className="w-3.5 h-3.5" />
              </div>
            )}
            {!sidebarCollapsed && (
              <span className="text-xs font-medium text-white truncate">
                {authReady && user ? profile?.displayName || user.displayName || 'Profile' : 'Login / Sign Up'}
              </span>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 zoya-surface-bg">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-7 border-b border-white/[0.08] bg-[#090714]/85 backdrop-blur-md flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setActiveScreen('home')}
            className="flex items-center gap-2.5 min-w-0"
          >
            <div className="w-7 h-7 rounded-full overflow-hidden border border-[#A855F7]/50 shrink-0 lg:hidden">
              <img
                src="/assets/aistudio/IMG_20261222_220243_a8178dd4.jpg"
                alt="PIYU AI"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-[50%_35%]"
              />
            </div>
            <span className="font-display text-sm sm:text-base font-bold tracking-tight text-white whitespace-nowrap">
              PIYU AI
            </span>
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isOnlineDotActive
                  ? 'bg-[#C084FC] shadow-[0_0_10px_#C084FC] animate-pulse'
                  : 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
              }`}
              title={isOnlineDotActive ? `Live: ${liveState}` : 'Online and Ready'}
            />
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveScreen(user ? 'profile' : 'login')}
              aria-label="Profile"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1D1730]/80 border border-white/10 flex items-center justify-center text-[#E9D5FF] hover:border-[#A855F7]/50 transition-colors"
            >
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Profile"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              ) : (
                <UserIcon className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveScreen('settings')}
              aria-label="Settings"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-[#1D1730]/80 border border-white/10 flex items-center justify-center text-[#E9D5FF] hover:border-[#A855F7]/50 transition-colors"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-7 py-5 pb-24 lg:pb-10">
          {greetingBanner && (
            <div className="mb-4 px-4 py-3 rounded-2xl bg-[#1D1730] border border-[#F472B6]/40 flex items-center justify-between gap-3 animate-zoya-fade">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">{greetingBanner.heading}</p>
                <p className="text-[11px] text-[#E9D5FF]/85 mt-0.5">{greetingBanner.body}</p>
              </div>
              <button
                type="button"
                onClick={() => setGreetingBanner(null)}
                className="min-h-[32px] px-2.5 rounded-lg bg-white/10 text-[11px] text-white shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {(activeScreen === 'home' ||
            activeScreen === 'girlfriend' ||
            activeScreen === 'chat' ||
            activeScreen === 'voice') && (
            <ModeSwitcher
              activeScreen={activeScreen}
              onSelectMode={(mode) => {
                if (mode === 'girlfriend') {
                  updateCompanionSettings({ personalityMode: 'girlfriend' });
                  setActiveScreen('girlfriend');
                } else if (mode === 'voice') {
                  setActiveScreen('voice');
                } else {
                  updateCompanionSettings({ personalityMode: 'assistant' });
                  setActiveScreen(activeScreen === 'chat' ? 'chat' : 'home');
                }
              }}
            />
          )}

          {activeScreen === 'home' && (
            <HomeView
              userName={
                companionSettings.relationship.nickname.trim() ||
                profile?.displayName ||
                user?.displayName ||
                undefined
              }
              liveState={liveState}
              orbScale={orbScale}
              muted={muted}
              liveError={liveError}
              sendingText={sendingText}
              onStartVoice={() => void startLiveSession()}
              onStopVoice={stopLiveSession}
              onToggleMute={() => setMuted((m) => !m)}
              onInterrupt={interruptSpeech}
              onOpenVoiceScreen={() => setActiveScreen('voice')}
              onNavigate={setActiveScreen}
              onSendMessage={sendChatMessage}
              latestAction={latestAction}
              onDismissAction={() => setLatestAction(null)}
            />
          )}

          {activeScreen === 'girlfriend' && (
            <GirlfriendModeView
              messages={messages}
              liveState={liveState}
              liveUserDraft={liveUserDraft}
              liveZoyaDraft={liveZoyaDraft}
              sendingText={sendingText}
              userName={profile?.displayName || user?.displayName || undefined}
              companionSettings={companionSettings}
              notificationPermission={notificationPermission}
              latestAction={latestAction}
              onDismissAction={() => setLatestAction(null)}
              onUpdateCompanionSettings={updateCompanionSettings}
              onRequestNotificationPermission={handleRequestNotificationPermission}
              onSendMessage={sendChatMessage}
              onStartVoice={() => void startLiveSession()}
              onOpenVoiceMode={() => setActiveScreen('voice')}
              onClearChat={() => {
                setMessages([]);
                clearLocalSessionMessages();
                setLastUserText('');
                setLastZoyaText('');
              }}
              onOpenSettings={() => setActiveScreen('settings')}
            />
          )}

          {activeScreen === 'chat' && (
            <ChatView
              messages={messages}
              liveState={liveState}
              liveUserDraft={liveUserDraft}
              liveZoyaDraft={liveZoyaDraft}
              sendingText={sendingText}
              userName={profile?.displayName || user?.displayName || undefined}
              latestAction={latestAction}
              onDismissAction={() => setLatestAction(null)}
              onSendMessage={sendChatMessage}
              onRegenerate={regenerateResponse}
              onNewChat={() => {
                setMessages([]);
                clearLocalSessionMessages();
                setLastUserText('');
                setLastZoyaText('');
              }}
              onClearChat={() => {
                setMessages([]);
                clearLocalSessionMessages();
              }}
              onOpenVoice={() => setActiveScreen('voice')}
            />
          )}

          {activeScreen === 'voice' && (
            <VoiceModeView
              voiceName={profile?.voiceName || 'Zephyr'}
              voiceSpeed={companionSettings.voiceSpeed}
              voicePitchCents={companionSettings.voicePitchCents}
              personalityMode={companionSettings.personalityMode}
              liveState={liveState}
              orbScale={orbScale}
              muted={muted}
              paused={voicePaused}
              liveError={liveError}
              liveUserDraft={liveUserDraft}
              liveZoyaDraft={liveZoyaDraft}
              lastUserText={lastUserText}
              lastZoyaText={lastZoyaText}
              latestAction={latestAction}
              onDismissAction={() => setLatestAction(null)}
              onChangeVoiceSpeed={(speed) => updateCompanionSettings({ voiceSpeed: speed })}
              onChangeVoicePitch={(cents) => updateCompanionSettings({ voicePitchCents: cents })}
              onChangePersonalityMode={(mode) => updateCompanionSettings({ personalityMode: mode })}
              onStartVoice={() => void startLiveSession()}
              onStopVoice={stopLiveSession}
              onTogglePause={toggleVoicePause}
              onToggleMute={() => setMuted((m) => !m)}
              onInterrupt={interruptSpeech}
              onClose={() => setActiveScreen('home')}
            />
          )}

          {activeScreen === 'history' && (
            <HistoryView
              isSignedIn={Boolean(user)}
              onSignIn={() => setActiveScreen('login')}
              records={savedHistory}
              onClearHistory={async () => {
                if (!user) return;
                await clearMessages(user.uid);
                setSavedHistory([]);
              }}
              onOpenChat={() => setActiveScreen('chat')}
            />
          )}

          {activeScreen === 'search' && <ResearchView />}

          {(activeScreen === 'youtube' || activeScreen === 'instagram') && (
            <CreatorStudioView
              initialPlatform={activeScreen === 'instagram' ? 'instagram' : 'youtube'}
            />
          )}

          {(activeScreen === 'notes' ||
            activeScreen === 'tasks' ||
            activeScreen === 'reminders' ||
            activeScreen === 'study' ||
            activeScreen === 'translate' ||
            activeScreen === 'writing') && (
            <DailyView
              initialSection={
                activeScreen === 'notes'
                  ? 'notes'
                  : activeScreen === 'tasks'
                    ? 'tasks'
                    : activeScreen === 'reminders'
                      ? 'reminders'
                      : 'helper'
              }
              initialHelperMode={
                activeScreen === 'study'
                  ? 'study'
                  : activeScreen === 'translate'
                    ? 'translate'
                    : activeScreen === 'writing'
                      ? 'email'
                      : 'summary'
              }
              isSignedIn={Boolean(user)}
              onSignIn={() => setActiveScreen('login')}
              notes={notes}
              tasks={tasks}
              reminders={reminders}
              notificationPermission={notificationPermission}
              onRequestNotificationPermission={handleRequestNotificationPermission}
              onAddNote={async (title, body) => {
                if (!user) return;
                const item = await addNote(user.uid, title, body);
                setNotes((prev) => [item, ...prev]);
              }}
              onUpdateNote={async (id, title, body) => {
                if (!user) return;
                await updateNote(user.uid, id, title, body);
                setNotes((prev) =>
                  prev.map((n) => (n.id === id ? { ...n, title, body } : n))
                );
              }}
              onDeleteNote={async (id) => {
                if (!user) return;
                await deleteNote(user.uid, id);
                setNotes((prev) => prev.filter((n) => n.id !== id));
              }}
              onAddTask={async (title, priority, dueDate) => {
                if (!user) return;
                const item = await addTask(user.uid, title, priority, dueDate);
                setTasks((prev) => [item, ...prev]);
              }}
              onToggleTask={async (id, completed) => {
                if (!user) return;
                await toggleTask(user.uid, id, completed);
                setTasks((prev) =>
                  prev.map((t) => (t.id === id ? { ...t, completed } : t))
                );
              }}
              onDeleteTask={async (id) => {
                if (!user) return;
                await deleteTask(user.uid, id);
                setTasks((prev) => prev.filter((t) => t.id !== id));
              }}
              onAddReminder={async (title, scheduledAt, note) => {
                if (!user) return;
                const item = await addReminder(user.uid, title, scheduledAt, note);
                const copy = formatReminderNotification(
                  item.title,
                  item.notes,
                  companionSettings.notificationTone
                );
                scheduleNativeReminderIfAvailable(item.id, copy.heading, copy.body, item.scheduledAt);
                setReminders((prev) => [item, ...prev]);
              }}
              onCompleteReminder={async (id) => {
                if (!user) return;
                await updateReminderStatus(user.uid, id, 'completed');
                setReminders((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, status: 'completed' } : r))
                );
              }}
              onDeleteReminder={async (id) => {
                if (!user) return;
                await deleteReminder(user.uid, id);
                setReminders((prev) => prev.filter((r) => r.id !== id));
              }}
            />
          )}

          {(activeScreen === 'phone' || activeScreen === 'settings') && (
            <MemoryDeviceView
              mode={activeScreen === 'phone' ? 'phone' : 'settings'}
              isSignedIn={Boolean(user)}
              onSignIn={() => setActiveScreen('login')}
              profile={profile}
              memories={memories}
              actionLog={actionLog}
              notificationPermission={notificationPermission}
              micPermission={micPermission}
              companionSettings={companionSettings}
              liveState={liveState}
              voicePaused={voicePaused}
              onUpdateCompanionSettings={updateCompanionSettings}
              onRequestNotificationPermission={handleRequestNotificationPermission}
              onCheckMicPermission={checkMicPermission}
              onStartVoice={() => void startLiveSession()}
              onToggleVoicePause={toggleVoicePause}
              onStopVoice={stopLiveSession}
              onUpdateProfile={async (updates) => {
                if (!user) return;
                await updateProfilePreferences(user.uid, updates);
                setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
              }}
              onAddMemory={async (content, category) => {
                if (!user) return;
                const item = await addMemory(user.uid, content, category);
                setMemories((prev) => [item, ...prev]);
              }}
              onUpdateMemory={async (id, updates) => {
                if (!user) return;
                await updateMemory(user.uid, id, updates);
                setMemories((prev) =>
                  prev.map((m) => (m.id === id ? { ...m, ...updates } : m))
                );
              }}
              onDeleteMemory={async (id) => {
                if (!user) return;
                await deleteMemory(user.uid, id);
                setMemories((prev) => prev.filter((m) => m.id !== id));
              }}
              onClearAllData={async () => {
                if (!user) return;
                await clearAllUserData(user.uid);
                clearLocalSessionMessages();
                setMemories([]);
                setNotes([]);
                setTasks([]);
                setReminders([]);
                setSavedHistory([]);
                setMessages([]);
              }}
              onTestDeviceAction={handleTestDeviceAction}
            />
          )}

          {activeScreen === 'profile' && (
            <ProfileView
              user={user}
              profile={profile}
              counts={{
                memories: memories.length,
                notes: notes.length,
                tasks: tasks.length,
                reminders: reminders.length,
                history: savedHistory.length,
              }}
              onOpenAuth={(mode) => setActiveScreen(mode)}
              onUpdateName={async (name) => {
                if (!user) return;
                await updateProfilePreferences(user.uid, { displayName: name });
                setProfile((prev) => (prev ? { ...prev, displayName: name } : prev));
              }}
              onSignOut={async () => {
                await signOutUser();
                setActiveScreen('home');
              }}
              onNavigate={setActiveScreen}
            />
          )}

          {(activeScreen === 'login' || activeScreen === 'signup') && (
            <AuthScreen
              mode={activeScreen}
              error={authError}
              onSwitchMode={(mode) => setActiveScreen(mode)}
              onGoogleAuth={handleGoogleSignIn}
              onBack={() => setActiveScreen('home')}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Home, Chat, Voice, History, Settings) */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 h-16 pb-safe border-t border-white/[0.08] bg-[#151027]/95 backdrop-blur-lg"
      >
        {MOBILE_NAV.map(({ screen, label, icon: Icon }) => {
          const active = activeScreen === screen;
          const isVoice = screen === 'voice';
          return (
            <button
              key={screen}
              type="button"
              onClick={() => setActiveScreen(screen)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors min-h-[44px] ${
                active ? 'text-[#C084FC]' : 'text-[#A49AB8]'
              }`}
            >
              {isVoice ? (
                <span
                  className={`w-9 h-9 -mt-3 rounded-full flex items-center justify-center transition-all ${
                    active || isOnlineDotActive
                      ? 'zoya-glow-btn text-white scale-105'
                      : 'zoya-gradient text-white shadow-md shadow-[#6D28D9]/40'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
              ) : (
                <Icon className="w-5 h-5" strokeWidth={active ? 2.2 : 1.7} />
              )}
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Optional Draggable In-App Floating Piyu Bubble */}
      <FloatingBubble
        visible={
          companionSettings.floatingBubbleEnabled &&
          activeScreen !== 'voice' &&
          activeScreen !== 'login' &&
          activeScreen !== 'signup'
        }
        liveState={liveState}
        muted={muted}
        paused={voicePaused}
        sendingText={sendingText}
        lastZoyaText={lastZoyaText}
        onSendMessage={async (text) => {
          await sendChatMessage(text, null);
        }}
        onStartVoice={() => void startLiveSession()}
        onTogglePause={toggleVoicePause}
        onToggleMute={() => setMuted((m) => !m)}
        onStopVoice={stopLiveSession}
        onOpenVoiceMode={() => setActiveScreen('voice')}
        onOpenChat={() => setActiveScreen('chat')}
        onDisableBubble={() => updateCompanionSettings({ floatingBubbleEnabled: false })}
      />
    </div>
  );
}
