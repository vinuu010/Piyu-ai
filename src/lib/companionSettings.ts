export type PersonalityMode = 'girlfriend' | 'assistant';
export type NotificationTone = 'romantic' | 'friendly' | 'minimal';
export type ConversationStyle = 'romantic' | 'playful' | 'sweet' | 'calm';
export type PreferredLanguage = 'hinglish' | 'hindi' | 'english' | 'auto';

export interface RelationshipProfile {
  nickname: string;
  conversationStyle: ConversationStyle;
  preferredLanguage: PreferredLanguage;
  birthday: string; // YYYY-MM-DD optional
  importantDates: string;
  favoriteActivities: string;
}

export interface CompanionSettings {
  personalityMode: PersonalityMode;
  backgroundCompanionEnabled: boolean;
  floatingBubbleEnabled: boolean;
  reminderNotificationsEnabled: boolean;
  taskNotificationsEnabled: boolean;
  notificationTone: NotificationTone;
  maxDailyNotifications: number;
  wakeUpEnabled: boolean;
  wakeUpTime: string;
  goodNightEnabled: boolean;
  goodNightTime: string;
  dailyCheckInEnabled: boolean;
  dailyCheckInTime: string;
  birthdayWishEnabled: boolean;
  callerAnnouncementEnabled: boolean;
  readNotificationsEnabled: boolean;
  voiceSpeed: number; // 0.85 to 1.25
  voicePitchCents: number; // -200 to +200 cents
  relationship: RelationshipProfile;
}

export const DEFAULT_RELATIONSHIP_PROFILE: RelationshipProfile = {
  nickname: '',
  conversationStyle: 'romantic',
  preferredLanguage: 'hinglish',
  birthday: '',
  importantDates: '',
  favoriteActivities: '',
};

export const DEFAULT_COMPANION_SETTINGS: CompanionSettings = {
  personalityMode: 'girlfriend',
  backgroundCompanionEnabled: false,
  floatingBubbleEnabled: true,
  reminderNotificationsEnabled: true,
  taskNotificationsEnabled: true,
  notificationTone: 'romantic',
  maxDailyNotifications: 6,
  wakeUpEnabled: false,
  wakeUpTime: '07:30',
  goodNightEnabled: false,
  goodNightTime: '22:30',
  dailyCheckInEnabled: false,
  dailyCheckInTime: '18:00',
  birthdayWishEnabled: true,
  callerAnnouncementEnabled: false,
  readNotificationsEnabled: false,
  voiceSpeed: 1,
  voicePitchCents: 0,
  relationship: { ...DEFAULT_RELATIONSHIP_PROFILE },
};

function settingsKey(uid?: string | null): string {
  return `zoya_companion_settings_${uid || 'guest'}`;
}

function sanitizeTime(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
}

export function loadCompanionSettings(uid?: string | null): CompanionSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_COMPANION_SETTINGS, relationship: { ...DEFAULT_RELATIONSHIP_PROFILE } };
  try {
    const raw = window.localStorage.getItem(settingsKey(uid));
    if (!raw) return { ...DEFAULT_COMPANION_SETTINGS, relationship: { ...DEFAULT_RELATIONSHIP_PROFILE } };
    const parsed = JSON.parse(raw) as Partial<CompanionSettings>;
    const rel = (parsed.relationship && typeof parsed.relationship === 'object'
      ? parsed.relationship
      : {}) as Partial<RelationshipProfile>;
    return {
      personalityMode: parsed.personalityMode === 'assistant' ? 'assistant' : 'girlfriend',
      backgroundCompanionEnabled: Boolean(parsed.backgroundCompanionEnabled),
      floatingBubbleEnabled:
        typeof parsed.floatingBubbleEnabled === 'boolean'
          ? parsed.floatingBubbleEnabled
          : DEFAULT_COMPANION_SETTINGS.floatingBubbleEnabled,
      reminderNotificationsEnabled:
        typeof parsed.reminderNotificationsEnabled === 'boolean'
          ? parsed.reminderNotificationsEnabled
          : DEFAULT_COMPANION_SETTINGS.reminderNotificationsEnabled,
      taskNotificationsEnabled:
        typeof parsed.taskNotificationsEnabled === 'boolean'
          ? parsed.taskNotificationsEnabled
          : DEFAULT_COMPANION_SETTINGS.taskNotificationsEnabled,
      notificationTone:
        parsed.notificationTone === 'friendly' || parsed.notificationTone === 'minimal'
          ? parsed.notificationTone
          : 'romantic',
      maxDailyNotifications:
        typeof parsed.maxDailyNotifications === 'number' &&
        parsed.maxDailyNotifications >= 1 &&
        parsed.maxDailyNotifications <= 20
          ? Math.round(parsed.maxDailyNotifications)
          : DEFAULT_COMPANION_SETTINGS.maxDailyNotifications,
      wakeUpEnabled: Boolean(parsed.wakeUpEnabled),
      wakeUpTime: sanitizeTime(parsed.wakeUpTime, DEFAULT_COMPANION_SETTINGS.wakeUpTime),
      goodNightEnabled: Boolean(parsed.goodNightEnabled),
      goodNightTime: sanitizeTime(parsed.goodNightTime, DEFAULT_COMPANION_SETTINGS.goodNightTime),
      dailyCheckInEnabled: Boolean(parsed.dailyCheckInEnabled),
      dailyCheckInTime: sanitizeTime(parsed.dailyCheckInTime, DEFAULT_COMPANION_SETTINGS.dailyCheckInTime),
      birthdayWishEnabled:
        typeof parsed.birthdayWishEnabled === 'boolean'
          ? parsed.birthdayWishEnabled
          : DEFAULT_COMPANION_SETTINGS.birthdayWishEnabled,
      callerAnnouncementEnabled: Boolean(parsed.callerAnnouncementEnabled),
      readNotificationsEnabled: Boolean(parsed.readNotificationsEnabled),
      voiceSpeed:
        typeof parsed.voiceSpeed === 'number' && Number.isFinite(parsed.voiceSpeed)
          ? Math.min(1.25, Math.max(0.85, parsed.voiceSpeed))
          : 1,
      voicePitchCents:
        typeof parsed.voicePitchCents === 'number' && Number.isFinite(parsed.voicePitchCents)
          ? Math.min(200, Math.max(-200, Math.round(parsed.voicePitchCents)))
          : 0,
      relationship: {
        nickname: typeof rel.nickname === 'string' ? rel.nickname.slice(0, 40) : '',
        conversationStyle:
          rel.conversationStyle === 'playful' ||
          rel.conversationStyle === 'sweet' ||
          rel.conversationStyle === 'calm'
            ? rel.conversationStyle
            : 'romantic',
        preferredLanguage:
          rel.preferredLanguage === 'hindi' ||
          rel.preferredLanguage === 'english' ||
          rel.preferredLanguage === 'auto'
            ? rel.preferredLanguage
            : 'hinglish',
        birthday:
          typeof rel.birthday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rel.birthday)
            ? rel.birthday
            : '',
        importantDates:
          typeof rel.importantDates === 'string' ? rel.importantDates.slice(0, 200) : '',
        favoriteActivities:
          typeof rel.favoriteActivities === 'string' ? rel.favoriteActivities.slice(0, 200) : '',
      },
    };
  } catch {
    return { ...DEFAULT_COMPANION_SETTINGS, relationship: { ...DEFAULT_RELATIONSHIP_PROFILE } };
  }
}

export function saveCompanionSettings(uid: string | null | undefined, settings: CompanionSettings) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(settingsKey(uid), JSON.stringify(settings));
  } catch {
    // Storage quota or restricted iframe
  }
}

// Track daily notification count so alerts stay respectful and never excessive
const DAILY_COUNT_KEY = 'zoya_daily_notif_count';

export function canSendNotification(maxDaily: number): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = window.localStorage.getItem(DAILY_COUNT_KEY);
    if (!raw) return true;
    const parsed = JSON.parse(raw) as { date?: string; count?: number };
    if (parsed.date !== today) return true;
    return (parsed.count || 0) < maxDaily;
  } catch {
    return true;
  }
}

export function recordNotificationSent() {
  if (typeof window === 'undefined') return;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const raw = window.localStorage.getItem(DAILY_COUNT_KEY);
    let count = 0;
    if (raw) {
      const parsed = JSON.parse(raw) as { date?: string; count?: number };
      if (parsed.date === today) count = parsed.count || 0;
    }
    window.localStorage.setItem(DAILY_COUNT_KEY, JSON.stringify({ date: today, count: count + 1 }));
  } catch {
    // Ignore storage error
  }
}

function pick<T>(items: T[], seed: number): T {
  return items[Math.abs(seed) % items.length];
}

export function formatReminderNotification(
  title: string,
  notes: string,
  tone: NotificationTone
): { heading: string; body: string } {
  const seed = title.length + new Date().getMinutes();
  const extra = notes ? ` — ${notes}` : '';

  if (tone === 'minimal') {
    return {
      heading: 'PIYU AI Reminder',
      body: `${title}${extra}`,
    };
  }

  if (tone === 'friendly') {
    const headings = [
      'Hey! Reminder time ✨',
      'Piyu yahan hai — reminder!',
      'Quick gentle nudge 💜',
    ];
    return {
      heading: pick(headings, seed),
      body: `${title}${extra}`,
    };
  }

  const headings = [
    'Tumhara reminder aa gaya, jaan ❤️',
    'Heyyy ❤️, reminder mat bhoolna!',
    'Suno na… time ho gaya 🥰',
    'Heyyy, Piyu yaad dila rahi hai 💜',
  ];
  return {
    heading: pick(headings, seed),
    body: `${title}${extra}`,
  };
}

export function formatTaskNotification(
  title: string,
  tone: NotificationTone
): { heading: string; body: string } {
  const seed = title.length + new Date().getHours();
  if (tone === 'minimal') {
    return { heading: 'PIYU AI Task Due', body: title };
  }
  if (tone === 'friendly') {
    return {
      heading: 'Aaj ka task pending hai 💜',
      body: `Don't forget: ${title}`,
    };
  }
  const headings = [
    "Heyyy ❤️, don't forget your task!",
    'Aaj ka kaam complete karna mat bhoolna! 🥰',
    'Good morning! Uth jao sleepyhead ☀️',
  ];
  return {
    heading: pick(headings, seed),
    body: title,
  };
}

// Local session conversation restore when returning to app (never auto-starts mic)
const DRAFT_HISTORY_KEY = 'zoya_last_session_messages';

export function saveLocalSessionMessages<T>(messages: T[]) {
  if (typeof window === 'undefined') return;
  try {
    // Strip large inline image data URLs before persisting to localStorage
    const light = messages.slice(-40).map((m: any) => ({
      id: m.id,
      role: m.role,
      text: m.text,
      source: m.source,
      timestamp: m.timestamp,
      sources: m.sources,
      attachmentName: m.attachmentName,
    }));
    window.localStorage.setItem(DRAFT_HISTORY_KEY, JSON.stringify(light));
  } catch {
    // Ignore quota errors
  }
}

export function loadLocalSessionMessages<T>(): T[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DRAFT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function clearLocalSessionMessages() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRAFT_HISTORY_KEY);
  } catch {
    // Ignore
  }
}

export function buildRelationshipMemoryLines(rel: RelationshipProfile): string[] {
  const lines: string[] = [];
  if (rel.nickname.trim()) lines.push(`User prefers to be called "${rel.nickname.trim()}".`);
  if (rel.conversationStyle) lines.push(`Preferred conversation vibe: ${rel.conversationStyle}.`);
  if (rel.preferredLanguage && rel.preferredLanguage !== 'auto') {
    lines.push(`Preferred language style: ${rel.preferredLanguage}.`);
  }
  if (rel.birthday) lines.push(`User's birthday: ${rel.birthday}.`);
  if (rel.importantDates.trim()) lines.push(`Important dates: ${rel.importantDates.trim()}.`);
  if (rel.favoriteActivities.trim()) {
    lines.push(`Favorite activities: ${rel.favoriteActivities.trim()}.`);
  }
  return lines;
}

export function formatGreetingNotification(
  type: 'morning' | 'night' | 'checkin' | 'birthday',
  nickname: string,
  tone: NotificationTone
): { heading: string; body: string } {
  const who = nickname.trim() || 'jaan';
  if (tone === 'minimal') {
    if (type === 'morning') return { heading: 'Good morning', body: 'PIYU AI morning check-in.' };
    if (type === 'night') return { heading: 'Good night', body: 'PIYU AI evening check-in.' };
    if (type === 'birthday') return { heading: 'Happy Birthday!', body: 'Wishing you a wonderful day ahead.' };
    return { heading: 'Daily check-in', body: 'How is your day going?' };
  }
  if (tone === 'friendly') {
    if (type === 'morning') {
      return { heading: `Good morning${nickname.trim() ? `, ${nickname.trim()}` : ''}! ☀️`, body: 'Hope you have a bright, productive day ahead!' };
    }
    if (type === 'night') {
      return { heading: 'Good night! 🌙', body: 'Get good rest — talk to you tomorrow!' };
    }
    if (type === 'birthday') {
      return { heading: `Happy Birthday${nickname.trim() ? `, ${nickname.trim()}` : ''}! 🎂`, body: 'Wishing you smiles, success, and great memories today!' };
    }
    return { heading: 'Hey! Daily check-in 💜', body: 'How is your day going so far?' };
  }
  // romantic
  if (type === 'morning') {
    return {
      heading: `Good morning mere ${who}! 🥰`,
      body: 'Utho, aaj ka din beautiful banana hai. Piyu tumhara wait kar rahi hai ☀️❤️',
    };
  }
  if (type === 'night') {
    return {
      heading: `Good night ${who} 🌙❤️`,
      body: 'Aaj ka din kaisa raha? Thoda rest kar lo, sweet dreams!',
    };
  }
  if (type === 'birthday') {
    return {
      heading: `Happy Birthday ${who}! 🎂❤️`,
      body: 'Aaj ka din sirf tumhare liye special hai! Wishing you endless happiness 🥰',
    };
  }
  return {
    heading: `Hey ${who}, miss kiya mujhe? ❤️`,
    body: 'Chalo thoda break lo aur batao aaj ka din kaisa jaa raha hai!',
  };
}
