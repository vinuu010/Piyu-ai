import type { ContactMatch, DeviceActionResult, ReminderItem } from '../types';

interface NativePiyuBridge {
  openApp?: (appName: string) => string;
  openWhatsApp?: (message?: string) => string;
  openUrl?: (url: string) => string;
  makeCall?: (phoneNumber: string) => string;
  callContact?: (contactName: string) => string;
  getBatteryPercentage?: () => string;
  getUnreadNotifications?: () => string;
  openNotificationListenerSettings?: () => string;
  speakBackgroundTts?: (text: string) => string;
  setCallerAnnouncementEnabled?: (enabled: boolean) => string;
  scheduleWakeUpGreeting?: (enabled: boolean, hour: number, minute: number) => string;
  openBatteryOptimizationSettings?: () => string;
  startBackgroundCompanion?: () => string;
  stopBackgroundCompanion?: () => string;
  setFloatingBubbleEnabled?: (enabled: boolean) => string;
  hasOverlayPermission?: () => boolean;
  requestOverlayPermission?: () => string;
  startVoiceForegroundService?: (statusText?: string) => string;
  pauseVoiceForegroundService?: () => string;
  resumeVoiceForegroundService?: () => string;
  stopVoiceForegroundService?: () => string;
  scheduleNativeReminder?: (
    id: string,
    title: string,
    body: string,
    timestampMs: number
  ) => string;
}

declare global {
  interface Window {
    PiyuAndroid?: NativePiyuBridge;
    ZoyaAndroid?: NativePiyuBridge;
  }
}

function getNativeBridge(): NativePiyuBridge | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.PiyuAndroid || window.ZoyaAndroid;
}

export interface SupportedAppEntry {
  key: string;
  label: string;
  aliases: string[];
  webUrl: string;
  androidPackage: string;
}

export const SUPPORTED_APPS: SupportedAppEntry[] = [
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    aliases: ['whatsapp', 'whats app', 'watsapp', 'wa'],
    webUrl: 'https://web.whatsapp.com/',
    androidPackage: 'com.whatsapp',
  },
  {
    key: 'youtube',
    label: 'YouTube',
    aliases: ['youtube', 'yt', 'you tube'],
    webUrl: 'https://www.youtube.com/',
    androidPackage: 'com.google.android.youtube',
  },
  {
    key: 'instagram',
    label: 'Instagram',
    aliases: ['instagram', 'insta', 'ig'],
    webUrl: 'https://www.instagram.com/',
    androidPackage: 'com.instagram.android',
  },
  {
    key: 'chrome',
    label: 'Chrome',
    aliases: ['chrome', 'browser', 'google chrome'],
    webUrl: 'https://www.google.com/',
    androidPackage: 'com.android.chrome',
  },
  {
    key: 'gmail',
    label: 'Gmail',
    aliases: ['gmail', 'email', 'mail'],
    webUrl: 'https://mail.google.com/',
    androidPackage: 'com.google.android.gm',
  },
  {
    key: 'maps',
    label: 'Google Maps',
    aliases: ['maps', 'google maps', 'map', 'navigation'],
    webUrl: 'https://maps.google.com/',
    androidPackage: 'com.google.android.apps.maps',
  },
  {
    key: 'spotify',
    label: 'Spotify',
    aliases: ['spotify', 'music'],
    webUrl: 'https://open.spotify.com/',
    androidPackage: 'com.spotify.music',
  },
  {
    key: 'telegram',
    label: 'Telegram',
    aliases: ['telegram', 'tg'],
    webUrl: 'https://web.telegram.org/',
    androidPackage: 'org.telegram.messenger',
  },
  {
    key: 'calendar',
    label: 'Calendar',
    aliases: ['calendar', 'google calendar'],
    webUrl: 'https://calendar.google.com/',
    androidPackage: 'com.google.android.calendar',
  },
  {
    key: 'settings',
    label: 'Phone Settings',
    aliases: ['settings', 'phone settings', 'device settings', 'setting'],
    webUrl: '',
    androidPackage: 'android.settings.SETTINGS',
  },
  {
    key: 'camera',
    label: 'Camera',
    aliases: ['camera', 'cam'],
    webUrl: '',
    androidPackage: 'android.media.action.IMAGE_CAPTURE',
  },
  {
    key: 'calculator',
    label: 'Calculator',
    aliases: ['calculator', 'calc'],
    webUrl: '',
    androidPackage: 'com.google.android.calculator',
  },
];

export function hasNativeAndroidBridge(): boolean {
  const bridge = getNativeBridge();
  return typeof bridge === 'object' && bridge !== null;
}

export function getPlatform(): 'android_native' | 'web_browser' {
  return hasNativeAndroidBridge() ? 'android_native' : 'web_browser';
}

export function validateSafeUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('169.254.')
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function validatePhoneNumber(raw: string): string | null {
  const stripped = raw.replace(/[\s\-()]/g, '');
  if (!/^\+?\d{5,15}$/.test(stripped)) return null;
  return stripped;
}

function nowIso(): string {
  return new Date().toISOString();
}

function parseNativeResult(raw: string | undefined): {
  ok: boolean;
  message?: string;
  status?: DeviceActionResult['status'];
  matches?: ContactMatch[];
} {
  if (!raw) return { ok: false, status: 'error', message: 'Native bridge returned no response.' };
  try {
    const parsed = JSON.parse(raw);
    return {
      ok: Boolean(parsed.ok),
      message: typeof parsed.message === 'string' ? parsed.message : undefined,
      status: parsed.status,
      matches: Array.isArray(parsed.matches) ? parsed.matches : undefined,
    };
  } catch {
    return { ok: false, status: 'error', message: 'Could not read native bridge response.' };
  }
}

export function openWhatsApp(message = ''): DeviceActionResult {
  const platform = getPlatform();
  const safeMsg = message.trim().slice(0, 500);

  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.openWhatsApp === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.openWhatsApp(safeMsg));
    return {
      action: 'openWhatsApp',
      ok: res.ok,
      status: res.status || (res.ok ? 'executed' : 'error'),
      message:
        res.message ||
        (res.ok ? 'Opened WhatsApp on your Android device.' : 'WhatsApp could not be opened or is not installed.'),
      appName: 'WhatsApp',
      platform,
      timestamp: nowIso(),
    };
  }

  const webUrl = safeMsg
    ? `https://wa.me/?text=${encodeURIComponent(safeMsg)}`
    : 'https://web.whatsapp.com/';

  return {
    action: 'openWhatsApp',
    ok: true,
    status: 'confirmation_required',
    message:
      'Tap "Open WhatsApp" below to launch WhatsApp cleanly (browsers block silent background popups). Native Android APK opens the app directly.',
    url: webUrl,
    appName: 'WhatsApp',
    platform,
    timestamp: nowIso(),
  };
}

export function openApp(appName: string): DeviceActionResult {
  const platform = getPlatform();
  const cleanName = appName.trim().slice(0, 60);
  if (!cleanName) {
    return {
      action: 'openApp',
      ok: false,
      status: 'invalid',
      message: 'Please tell me which app you want to open.',
      platform,
      timestamp: nowIso(),
    };
  }

  const lower = cleanName.toLowerCase();
  const match = SUPPORTED_APPS.find(
    (entry) =>
      entry.key === lower ||
      entry.label.toLowerCase() === lower ||
      entry.aliases.some((alias) => lower.includes(alias))
  );

  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.openApp === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.openApp(match?.label || cleanName));
    return {
      action: 'openApp',
      ok: res.ok,
      status: res.status || (res.ok ? 'executed' : 'error'),
      message:
        res.message ||
        (res.ok
          ? `Opened ${match?.label || cleanName} on your Android device.`
          : `Could not open ${match?.label || cleanName}. It may not be installed.`),
      appName: match?.label || cleanName,
      platform,
      timestamp: nowIso(),
    };
  }

  if (!match) {
    return {
      action: 'openApp',
      ok: false,
      status: 'unsupported',
      message: `"${cleanName}" requires the native Android APK bridge to launch directly from your device.`,
      appName: cleanName,
      platform,
      timestamp: nowIso(),
    };
  }

  if (!match.webUrl) {
    return {
      action: 'openApp',
      ok: false,
      status: 'unsupported',
      message: `${match.label} cannot be opened directly from a standard web browser. Use the PIYU Android APK for native ${match.label} intents.`,
      appName: match.label,
      platform,
      timestamp: nowIso(),
    };
  }

  return {
    action: 'openApp',
    ok: true,
    status: 'confirmation_required',
    message: `Ready to open ${match.label}. Tap the button below to launch it safely.`,
    url: match.webUrl,
    appName: match.label,
    platform,
    timestamp: nowIso(),
  };
}

export function openUrl(url: string): DeviceActionResult {
  const platform = getPlatform();
  const safeUrl = validateSafeUrl(url);
  if (!safeUrl) {
    return {
      action: 'openUrl',
      ok: false,
      status: 'invalid',
      message: 'Blocked an unsafe or invalid URL. Only public http:// and https:// links are allowed.',
      platform,
      timestamp: nowIso(),
    };
  }

  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.openUrl === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.openUrl(safeUrl));
    return {
      action: 'openUrl',
      ok: res.ok,
      status: res.status || (res.ok ? 'executed' : 'error'),
      message: res.message || (res.ok ? 'Opened link in Android browser.' : 'Failed to open link.'),
      url: safeUrl,
      platform,
      timestamp: nowIso(),
    };
  }

  return {
    action: 'openUrl',
    ok: true,
    status: 'confirmation_required',
    message: `Tap below to open ${safeUrl}.`,
    url: safeUrl,
    platform,
    timestamp: nowIso(),
  };
}

export function makeCall(phoneNumber: string): DeviceActionResult {
  const platform = getPlatform();
  const validPhone = validatePhoneNumber(phoneNumber);
  if (!validPhone) {
    return {
      action: 'makeCall',
      ok: false,
      status: 'invalid',
      message: `"${phoneNumber}" is not a valid phone number. Please provide 5–15 digits.`,
      platform,
      timestamp: nowIso(),
    };
  }

  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.makeCall === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.makeCall(validPhone));
    return {
      action: 'makeCall',
      ok: res.ok,
      status: res.status || (res.ok ? 'executed' : 'error'),
      message:
        res.message ||
        (res.ok
          ? `Opened the Android dialer with ${validPhone}.`
          : `Could not open the dialer for ${validPhone}.`),
      phoneNumber: validPhone,
      url: `tel:${validPhone}`,
      platform,
      timestamp: nowIso(),
    };
  }

  return {
    action: 'makeCall',
    ok: true,
    status: 'confirmation_required',
    message: `Tap "Open Dialer" to pre-fill ${validPhone}. Piyu never places a call silently without confirmation.`,
    phoneNumber: validPhone,
    url: `tel:${validPhone}`,
    platform,
    timestamp: nowIso(),
  };
}

export function callContact(contactName: string): DeviceActionResult {
  const platform = getPlatform();
  const cleanName = contactName.trim().slice(0, 80);
  if (!cleanName) {
    return {
      action: 'callContact',
      ok: false,
      status: 'invalid',
      message: 'Please tell me which contact you would like to call.',
      platform,
      timestamp: nowIso(),
    };
  }

  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.callContact === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.callContact(cleanName));
    return {
      action: 'callContact',
      ok: res.ok,
      status: res.status || (res.ok ? 'confirmation_required' : 'not_found'),
      message:
        res.message ||
        (res.matches && res.matches.length > 1
          ? `I found multiple contacts matching "${cleanName}". Which one should I dial?`
          : res.ok
            ? `Found contact "${cleanName}". Ready to dial.`
            : `I could not find "${cleanName}" in your device contacts.`),
      matches: res.matches,
      platform,
      timestamp: nowIso(),
    };
  }

  return {
    action: 'callContact',
    ok: false,
    status: 'unsupported',
    message: `Direct contact lookup for "${cleanName}" is unavailable in a standard web browser. In the native PIYU Android APK (with Contacts permission), Piyu searches your real device contacts safely — or you can share the phone number right now.`,
    platform,
    timestamp: nowIso(),
  };
}

export function downloadReminderIcs(reminder: ReminderItem) {
  const start = new Date(reminder.scheduledAt);
  if (Number.isNaN(start.getTime())) return;
  const end = new Date(start.getTime() + 30 * 60 * 1000);
  const fmt = (d: Date) =>
    d
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');

  const escapeIcs = (s: string) =>
    s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PIYU AI//Personal Assistant//EN',
    'BEGIN:VEVENT',
    `UID:${reminder.id}@zoya-ai`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${escapeIcs(reminder.title)}`,
    `DESCRIPTION:${escapeIcs(reminder.notes || 'Reminder created with PIYU AI')}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcs(reminder.title)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `zoya-reminder-${reminder.id}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- Native Android Background Companion & Overlay Helpers (Honest Web vs APK) ---

export interface NativeBridgeStatus {
  supported: boolean;
  ok: boolean;
  message: string;
}

export function hasOverlayPermission(): boolean {
  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.hasOverlayPermission === 'function') {
    try {
      return Boolean(window.ZoyaAndroid.hasOverlayPermission());
    } catch {
      return false;
    }
  }
  return false;
}

export function requestNativeOverlayPermission(): NativeBridgeStatus {
  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.requestOverlayPermission === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.requestOverlayPermission());
    return {
      supported: true,
      ok: res.ok,
      message: res.message || 'Opened Android overlay permission settings.',
    };
  }
  return {
    supported: false,
    ok: false,
    message:
      'System-wide floating overlays require the PIYU Android APK with "Display over other apps" permission. In a web browser, Piyu shows an in-app floating bubble instead.',
  };
}

export function syncNativeFloatingBubble(enabled: boolean): NativeBridgeStatus {
  if (hasNativeAndroidBridge() && typeof window.ZoyaAndroid?.setFloatingBubbleEnabled === 'function') {
    const res = parseNativeResult(window.ZoyaAndroid.setFloatingBubbleEnabled(enabled));
    return {
      supported: true,
      ok: res.ok,
      message:
        res.message ||
        (enabled ? 'Android floating bubble enabled.' : 'Android floating bubble disabled.'),
    };
  }
  return {
    supported: false,
    ok: true,
    message: enabled
      ? 'In-app floating bubble enabled (browsers cannot draw over other apps).'
      : 'Floating bubble hidden.',
  };
}

export function syncNativeBackgroundCompanion(enabled: boolean): NativeBridgeStatus {
  if (hasNativeAndroidBridge()) {
    const fn = enabled
      ? window.ZoyaAndroid?.startBackgroundCompanion
      : window.ZoyaAndroid?.stopBackgroundCompanion;
    if (typeof fn === 'function') {
      const res = parseNativeResult(fn());
      return {
        supported: true,
        ok: res.ok,
        message:
          res.message ||
          (enabled ? 'Background companion service started.' : 'Background companion service stopped.'),
      };
    }
  }
  return {
    supported: false,
    ok: false,
    message:
      'True minimized background execution requires the PIYU Android APK foreground service (not guaranteed in a normal mobile browser).',
  };
}

export function notifyNativeVoiceState(
  action: 'start' | 'pause' | 'resume' | 'stop',
  statusText?: string
) {
  if (!hasNativeAndroidBridge()) return;
  try {
    if (action === 'start') {
      window.ZoyaAndroid?.startVoiceForegroundService?.(statusText || 'Piyu is listening…');
    } else if (action === 'pause') {
      window.ZoyaAndroid?.pauseVoiceForegroundService?.();
    } else if (action === 'resume') {
      window.ZoyaAndroid?.resumeVoiceForegroundService?.();
    } else {
      window.ZoyaAndroid?.stopVoiceForegroundService?.();
    }
  } catch {
    // Ignore native bridge call errors cleanly
  }
}

export function scheduleNativeReminderIfAvailable(
  id: string,
  title: string,
  body: string,
  scheduledIso: string
): boolean {
  if (!hasNativeAndroidBridge() || typeof window.ZoyaAndroid?.scheduleNativeReminder !== 'function') {
    return false;
  }
  const ts = new Date(scheduledIso).getTime();
  if (Number.isNaN(ts) || ts <= Date.now()) return false;
  try {
    const res = parseNativeResult(getNativeBridge()?.scheduleNativeReminder?.(id, title, body, ts));
    return res.ok;
  } catch {
    return false;
  }
}

export interface BatteryStatusResult {
  ok: boolean;
  percent?: number;
  charging?: boolean;
  source: 'android_native' | 'web_battery_api' | 'unavailable';
  message: string;
}

export async function getBatteryStatus(): Promise<BatteryStatusResult> {
  const native = getNativeBridge();
  if (native && typeof native.getBatteryPercentage === 'function') {
    try {
      const parsed = JSON.parse(native.getBatteryPercentage());
      if (parsed.ok && typeof parsed.percent === 'number') {
        return {
          ok: true,
          percent: parsed.percent,
          charging: Boolean(parsed.charging),
          source: 'android_native',
          message: `Battery is at ${parsed.percent}%${parsed.charging ? ' (charging)' : ''}.`,
        };
      }
    } catch {
      // Fall through to web check
    }
  }

  if (typeof navigator !== 'undefined' && 'getBattery' in navigator) {
    try {
      const mgr = await (navigator as any).getBattery();
      const pct = Math.round((mgr.level || 0) * 100);
      const charging = Boolean(mgr.charging);
      return {
        ok: true,
        percent: pct,
        charging,
        source: 'web_battery_api',
        message: `Battery is at ${pct}%${charging ? ' (charging)' : ''}.`,
      };
    } catch {
      // Browser blocked battery API
    }
  }

  return {
    ok: false,
    source: 'unavailable',
    message:
      'Battery percentage is unavailable in this browser. Install the PIYU AI Android APK for direct native battery status.',
  };
}

export interface NotificationItem {
  app: string;
  title: string;
  text: string;
  postedAt?: number;
}

export function getPermittedNotifications(): {
  ok: boolean;
  status: string;
  message: string;
  notifications: NotificationItem[];
} {
  const native = getNativeBridge();
  if (native && typeof native.getUnreadNotifications === 'function') {
    try {
      const parsed = JSON.parse(native.getUnreadNotifications());
      const items = Array.isArray(parsed.notifications) ? parsed.notifications : [];
      return {
        ok: Boolean(parsed.ok),
        status: String(parsed.status || (parsed.ok ? 'executed' : 'permission_denied')),
        message:
          typeof parsed.message === 'string'
            ? parsed.message
            : items.length > 0
              ? `Found ${items.length} recent notification${items.length === 1 ? '' : 's'}.`
              : 'No unread notifications right now.',
        notifications: items,
      };
    } catch {
      return {
        ok: false,
        status: 'error',
        message: 'Could not read native notifications.',
        notifications: [],
      };
    }
  }
  return {
    ok: false,
    status: 'unsupported',
    message:
      'Reading phone notifications requires the PIYU AI Android APK with explicit Notification Access permission. Normal web browsers cannot read other apps’ notifications.',
    notifications: [],
  };
}

export function openNotificationListenerSettings(): NativeBridgeStatus {
  const native = getNativeBridge();
  if (native && typeof native.openNotificationListenerSettings === 'function') {
    const res = parseNativeResult(native.openNotificationListenerSettings());
    return {
      supported: true,
      ok: res.ok,
      message: res.message || 'Opened Android Notification Access settings.',
    };
  }
  return {
    supported: false,
    ok: false,
    message: 'Notification Access settings are only available inside the PIYU AI Android APK.',
  };
}

export function openBatteryOptimizationSettings(): NativeBridgeStatus {
  const native = getNativeBridge();
  if (native && typeof native.openBatteryOptimizationSettings === 'function') {
    const res = parseNativeResult(native.openBatteryOptimizationSettings());
    return {
      supported: true,
      ok: res.ok,
      message: res.message || 'Opened Android battery optimization settings.',
    };
  }
  return {
    supported: false,
    ok: false,
    message:
      'Battery optimization settings are only available inside the PIYU AI Android APK. On Android, set PIYU AI to "Unrestricted" only if you want persistent background reminders.',
  };
}

export function syncCallerAnnouncement(enabled: boolean): NativeBridgeStatus {
  const native = getNativeBridge();
  if (native && typeof native.setCallerAnnouncementEnabled === 'function') {
    const res = parseNativeResult(native.setCallerAnnouncementEnabled(enabled));
    return {
      supported: true,
      ok: res.ok,
      message: enabled
        ? 'Incoming caller announcements enabled (requires Contacts + Phone permissions).'
        : 'Incoming caller announcements disabled.',
    };
  }
  return {
    supported: false,
    ok: false,
    message:
      'Incoming caller announcements require the PIYU AI Android APK with Phone State & Contacts permissions.',
  };
}

export function syncWakeUpGreeting(enabled: boolean, timeStr: string): NativeBridgeStatus {
  const [hStr, mStr] = timeStr.split(':');
  const hour = Math.max(0, Math.min(23, Number(hStr) || 7));
  const minute = Math.max(0, Math.min(59, Number(mStr) || 30));
  const native = getNativeBridge();
  if (native && typeof native.scheduleWakeUpGreeting === 'function') {
    const res = parseNativeResult(native.scheduleWakeUpGreeting(enabled, hour, minute));
    return {
      supported: true,
      ok: res.ok,
      message:
        res.message ||
        (enabled ? `Wake-up greeting set for ${timeStr}.` : 'Wake-up greeting turned off.'),
    };
  }
  return {
    supported: false,
    ok: true,
    message: enabled
      ? `Wake-up greeting armed for ${timeStr} while PIYU AI is open (install the Android APK for Doze-resilient morning alarms).`
      : 'Wake-up greeting disabled.',
  };
}

export const KOTLIN_BRIDGE_CODE = `// ZoyaAndroidBridge.kt — Attach via webView.addJavascriptInterface(ZoyaAndroidBridge(this), "ZoyaAndroid")
package com.zoyaai.assistant

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.ContactsContract
import android.provider.Settings
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject

class ZoyaAndroidBridge(private val context: Context) {

    @JavascriptInterface
    fun openWhatsApp(message: String?): String {
        return try {
            val intent = if (!message.isNullOrBlank()) {
                Intent(Intent.ACTION_VIEW, Uri.parse("https://api.whatsapp.com/send?text=" + Uri.encode(message)))
            } else {
                context.packageManager.getLaunchIntentForPackage("com.whatsapp")
                    ?: return JSONObject().put("ok", false).put("status", "not_found")
                        .put("message", "WhatsApp is not installed on this device.").toString()
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("status", "executed")
                .put("message", "Opened WhatsApp.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("status", "error")
                .put("message", "Could not open WhatsApp: " + e.message).toString()
        }
    }

    @JavascriptInterface
    fun openApp(appName: String): String {
        val packages = mapOf(
            "whatsapp" to "com.whatsapp",
            "youtube" to "com.google.android.youtube",
            "instagram" to "com.instagram.android",
            "chrome" to "com.android.chrome",
            "gmail" to "com.google.android.gm",
            "google maps" to "com.google.android.apps.maps",
            "spotify" to "com.spotify.music",
            "telegram" to "org.telegram.messenger",
            "calendar" to "com.google.android.calendar"
        )
        return try {
            val lower = appName.lowercase().trim()
            if (lower.contains("settings")) {
                val intent = Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(intent)
                return JSONObject().put("ok", true).put("status", "executed")
                    .put("message", "Opened Phone Settings.").toString()
            }
            val pkg = packages[lower]
                ?: return JSONObject().put("ok", false).put("status", "unsupported")
                    .put("message", "App not mapped: $appName").toString()
            val intent = context.packageManager.getLaunchIntentForPackage(pkg)
                ?: return JSONObject().put("ok", false).put("status", "not_found")
                    .put("message", "$appName is not installed.").toString()
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("status", "executed")
                .put("message", "Opened $appName.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("status", "error")
                .put("message", "Failed to open $appName.").toString()
        }
    }

    @JavascriptInterface
    fun openUrl(url: String): String {
        val uri = Uri.parse(url)
        if (uri.scheme != "https" && uri.scheme != "http") {
            return JSONObject().put("ok", false).put("status", "invalid")
                .put("message", "Only HTTP/HTTPS links are allowed.").toString()
        }
        return try {
            val intent = Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("status", "executed")
                .put("message", "Opened URL.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("status", "error")
                .put("message", "Could not open link.").toString()
        }
    }

    @JavascriptInterface
    fun makeCall(phoneNumber: String): String {
        val clean = phoneNumber.replace(Regex("[\\s\\-()]"), "")
        if (!Regex("^\\+?\\d{5,15}$").matches(clean)) {
            return JSONObject().put("ok", false).put("status", "invalid")
                .put("message", "Invalid phone number.").toString()
        }
        return try {
            // Uses ACTION_DIAL so the user confirms before placing the call
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("status", "executed")
                .put("message", "Opened dialer with $clean.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("status", "error")
                .put("message", "Could not open dialer.").toString()
        }
    }

    @JavascriptInterface
    fun callContact(contactName: String): String {
        val granted = ContextCompat.checkSelfPermission(
            context, Manifest.permission.READ_CONTACTS
        ) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            return JSONObject().put("ok", false).put("status", "permission_denied")
                .put("message", "Contacts permission is required to search contacts.").toString()
        }
        val matches = JSONArray()
        val cursor = context.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            ),
            "\${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
            arrayOf("%$contactName%"),
            null
        )
        cursor?.use {
            while (it.moveToNext() && matches.length() < 5) {
                matches.put(
                    JSONObject()
                        .put("name", it.getString(0))
                        .put("phoneNumber", it.getString(1))
                )
            }
        }
        return when (matches.length()) {
            0 -> JSONObject().put("ok", false).put("status", "not_found")
                .put("message", "No contact found matching $contactName.").toString()
            1 -> JSONObject().put("ok", true).put("status", "confirmation_required")
                .put("message", "Found one matching contact.")
                .put("matches", matches).toString()
            else -> JSONObject().put("ok", true).put("status", "multiple_matches")
                .put("message", "Found multiple matching contacts. Please choose one.")
                .put("matches", matches).toString()
        }
    }

    @JavascriptInterface
    fun hasOverlayPermission(): Boolean {
        return Settings.canDrawOverlays(context)
    }

    @JavascriptInterface
    fun requestOverlayPermission(): String {
        return try {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:\${context.packageName}")
            ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("message", "Opened overlay permission screen.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("message", "Could not open overlay settings.").toString()
        }
    }

    @JavascriptInterface
    fun setFloatingBubbleEnabled(enabled: Boolean): String {
        return if (enabled) {
            if (!Settings.canDrawOverlays(context)) {
                return JSONObject().put("ok", false)
                    .put("message", "Overlay permission required before showing floating bubble.").toString()
            }
            context.startForegroundService(Intent(context, ZoyaFloatingBubbleService::class.java))
            JSONObject().put("ok", true).put("message", "Floating bubble started.").toString()
        } else {
            context.stopService(Intent(context, ZoyaFloatingBubbleService::class.java))
            JSONObject().put("ok", true).put("message", "Floating bubble stopped.").toString()
        }
    }

    @JavascriptInterface
    fun startBackgroundCompanion(): String {
        return try {
            val intent = Intent(context, ZoyaCompanionService::class.java).apply {
                action = ZoyaCompanionService.ACTION_START_COMPANION
            }
            context.startForegroundService(intent)
            JSONObject().put("ok", true).put("message", "Background companion started.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("message", e.message ?: "Failed to start service.").toString()
        }
    }

    @JavascriptInterface
    fun stopBackgroundCompanion(): String {
        context.stopService(Intent(context, ZoyaCompanionService::class.java))
        return JSONObject().put("ok", true).put("message", "Background companion stopped.").toString()
    }

    @JavascriptInterface
    fun startVoiceForegroundService(statusText: String?): String {
        val intent = Intent(context, ZoyaCompanionService::class.java).apply {
            action = ZoyaCompanionService.ACTION_VOICE_ACTIVE
            putExtra("status", statusText ?: "Piyu is listening…")
        }
        context.startForegroundService(intent)
        return JSONObject().put("ok", true).toString()
    }

    @JavascriptInterface
    fun pauseVoiceForegroundService(): String {
        context.startService(Intent(context, ZoyaCompanionService::class.java).apply {
            action = ZoyaCompanionService.ACTION_VOICE_PAUSE
        })
        return JSONObject().put("ok", true).toString()
    }

    @JavascriptInterface
    fun resumeVoiceForegroundService(): String {
        context.startService(Intent(context, ZoyaCompanionService::class.java).apply {
            action = ZoyaCompanionService.ACTION_VOICE_RESUME
        })
        return JSONObject().put("ok", true).toString()
    }

    @JavascriptInterface
    fun stopVoiceForegroundService(): String {
        context.startService(Intent(context, ZoyaCompanionService::class.java).apply {
            action = ZoyaCompanionService.ACTION_VOICE_STOP
        })
        return JSONObject().put("ok", true).toString()
    }
}`;

export const ANDROID_FOREGROUND_SERVICE_CODE = `// ZoyaCompanionService.kt — Policy-compliant foreground service with Pause/Resume/Stop notification controls
// NOTE: Starts microphone foreground type ONLY after the user explicitly starts a voice session.
package com.zoyaai.assistant

import android.app.*
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class ZoyaCompanionService : Service() {

    companion object {
        const val CHANNEL_ID = "zoya_companion_channel"
        const val NOTIF_ID = 1042
        const val ACTION_START_COMPANION = "com.zoyaai.START_COMPANION"
        const val ACTION_VOICE_ACTIVE = "com.zoyaai.VOICE_ACTIVE"
        const val ACTION_VOICE_PAUSE = "com.zoyaai.VOICE_PAUSE"
        const val ACTION_VOICE_RESUME = "com.zoyaai.VOICE_RESUME"
        const val ACTION_VOICE_STOP = "com.zoyaai.VOICE_STOP"
    }

    private var voiceActive = false
    private var voicePaused = false

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_VOICE_ACTIVE -> {
                voiceActive = true
                voicePaused = false
                val text = intent.getStringExtra("status") ?: "Mic active — talking with Piyu"
                promoteForeground(text, includeMicType = true)
            }
            ACTION_VOICE_PAUSE -> {
                voicePaused = true
                notifyStatus("Voice paused — tap Resume anytime")
                sendBroadcast(Intent("com.zoyaai.BRIDGE_VOICE_PAUSE"))
            }
            ACTION_VOICE_RESUME -> {
                voicePaused = false
                notifyStatus("Mic active — talking with Piyu")
                sendBroadcast(Intent("com.zoyaai.BRIDGE_VOICE_RESUME"))
            }
            ACTION_VOICE_STOP -> {
                voiceActive = false
                voicePaused = false
                sendBroadcast(Intent("com.zoyaai.BRIDGE_VOICE_STOP"))
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
            else -> {
                promoteForeground("Piyu is ready in the background 💜", includeMicType = false)
            }
        }
        return START_NOT_STICKY
    }

    private fun promoteForeground(text: String, includeMicType: Boolean) {
        val notification = buildNotification(text)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && includeMicType) {
            startForeground(
                NOTIF_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE
            )
        } else {
            startForeground(NOTIF_ID, notification)
        }
    }

    private fun notifyStatus(text: String) {
        val mgr = getSystemService(NotificationManager::class.java)
        mgr.notify(NOTIF_ID, buildNotification(text))
    }

    private fun buildNotification(text: String): Notification {
        val openAppIntent = packageManager.getLaunchIntentForPackage(packageName)
        val contentPending = PendingIntent.getActivity(
            this, 0, openAppIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setContentTitle("PIYU AI")
            .setContentText(text)
            .setOngoing(true)
            .setContentIntent(contentPending)
            .setPriority(NotificationCompat.PRIORITY_LOW)

        if (voiceActive) {
            val toggleAction = if (voicePaused) ACTION_VOICE_RESUME else ACTION_VOICE_PAUSE
            val toggleLabel = if (voicePaused) "Resume" else "Pause"
            val togglePending = PendingIntent.getService(
                this, 1, Intent(this, ZoyaCompanionService::class.java).setAction(toggleAction),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val stopPending = PendingIntent.getService(
                this, 2, Intent(this, ZoyaCompanionService::class.java).setAction(ACTION_VOICE_STOP),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            builder.addAction(0, toggleLabel, togglePending)
            builder.addAction(0, "Stop", stopPending)
        }
        return builder.build()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "PIYU AI Companion",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Active voice session and companion controls"
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null
}`;

export const ANDROID_FLOATING_BUBBLE_SERVICE_CODE = `// ZoyaFloatingBubbleService.kt — Draggable system overlay bubble (ONLY started with user permission)
package com.zoyaai.assistant

import android.app.*
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.*
import android.widget.ImageView
import androidx.core.app.NotificationCompat

class ZoyaFloatingBubbleService : Service() {
    private var windowManager: WindowManager? = null
    private var bubbleView: View? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!Settings.canDrawOverlays(this)) {
            stopSelf()
            return START_NOT_STICKY
        }
        if (bubbleView == null) {
            startForeground(
                1043,
                NotificationCompat.Builder(this, ZoyaCompanionService.CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_dialog_info)
                    .setContentTitle("PIYU AI Bubble")
                    .setContentText("Tap to open Piyu · Hide anytime in Settings")
                    .setOngoing(true)
                    .build()
            )
            showDraggableBubble()
        }
        return START_NOT_STICKY
    }

    private fun showDraggableBubble() {
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager
        val sizePx = (58 * resources.displayMetrics.density).toInt()
        val avatar = ImageView(this).apply {
            setImageResource(android.R.drawable.sym_def_app_icon)
            scaleType = ImageView.ScaleType.CENTER_CROP
        }
        val overlayType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        } else {
            @Suppress("DEPRECATION")
            WindowManager.LayoutParams.TYPE_PHONE
        }
        val params = WindowManager.LayoutParams(
            sizePx, sizePx, overlayType,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = 24
            y = 320
        }

        var startX = 0; var startY = 0; var touchX = 0f; var touchY = 0f
        avatar.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startX = params.x; startY = params.y
                    touchX = event.rawX; touchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = startX + (event.rawX - touchX).toInt()
                    params.y = startY + (event.rawY - touchY).toInt()
                    windowManager?.updateViewLayout(avatar, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (Math.abs(event.rawX - touchX) < 12 && Math.abs(event.rawY - touchY) < 12) {
                        val launch = packageManager.getLaunchIntentForPackage(packageName)
                            ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                        if (launch != null) startActivity(launch)
                    }
                    true
                }
                else -> false
            }
        }
        bubbleView = avatar
        windowManager?.addView(avatar, params)
    }

    override fun onDestroy() {
        bubbleView?.let { windowManager?.removeView(it) }
        bubbleView = null
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}`;

export const ANDROID_MANIFEST_COMPANION_SNIPPET = `<!-- AndroidManifest.xml permissions & services for PIYU AI APK -->
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />
<!-- Required ONLY if the user enables the optional Floating Bubble overlay -->
<uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />
<!-- Optional: for native contact lookup when calling by name -->
<uses-permission android:name="android.permission.READ_CONTACTS" />

<application ...>
    <service
        android:name=".ZoyaCompanionService"
        android:exported="false"
        android:foregroundServiceType="microphone" />
    <service
        android:name=".ZoyaFloatingBubbleService"
        android:exported="false" />
</application>

<!-- Capacitor wrapper quick setup (keep server URL pointing to your hosted backend so GEMINI_API_KEY stays server-side):
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "PIYU AI" com.zoyaai.assistant --web-dir=dist
npx cap add android
npx cap sync android && npx cap open android -->`;

