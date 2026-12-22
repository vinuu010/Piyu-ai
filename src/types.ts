export type AppScreen =
  | 'home'
  | 'girlfriend'
  | 'chat'
  | 'voice'
  | 'history'
  | 'search'
  | 'youtube'
  | 'instagram'
  | 'notes'
  | 'tasks'
  | 'reminders'
  | 'study'
  | 'translate'
  | 'writing'
  | 'phone'
  | 'profile'
  | 'settings'
  | 'login'
  | 'signup';

export type VoicePreset =
  | 'Zephyr'
  | 'Kore'
  | 'Aoede'
  | 'Leda'
  | 'Callirrhoe'
  | 'Autonoe';

export type MemoryCategory =
  | 'preference'
  | 'routine'
  | 'goal'
  | 'creator'
  | 'personal';

export type LiveSessionState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'error';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  memoryEnabled: boolean;
  voiceName: VoicePreset;
  theme: 'dark' | 'light';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemoryItem {
  id: string;
  ownerId: string;
  content: string;
  category: MemoryCategory;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  dueDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderItem {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  scheduledAt: string;
  status: 'scheduled' | 'triggered' | 'completed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CitationSource {
  url: string;
  title: string;
}

export interface ImageAttachment {
  name: string;
  mimeType: string;
  data: string; // raw base64 without data: prefix
  previewUrl: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source: 'voice' | 'text';
  timestamp: string;
  sources?: CitationSource[];
  attachmentPreviewUrl?: string;
  attachmentName?: string;
}

export interface ContactMatch {
  name: string;
  phoneNumber: string;
  label?: string;
}

export interface DeviceActionResult {
  action: 'openWhatsApp' | 'openApp' | 'openUrl' | 'makeCall' | 'callContact';
  ok: boolean;
  status:
    | 'executed'
    | 'confirmation_required'
    | 'multiple_matches'
    | 'not_found'
    | 'unsupported'
    | 'permission_denied'
    | 'invalid'
    | 'error';
  message: string;
  url?: string;
  phoneNumber?: string;
  appName?: string;
  matches?: ContactMatch[];
  platform: 'android_native' | 'web_browser';
  timestamp: string;
}
