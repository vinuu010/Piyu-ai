package com.piyuai.assistant

import android.Manifest
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.net.Uri
import android.os.BatteryManager
import android.os.Build
import android.os.PowerManager
import android.provider.ContactsContract
import android.provider.Settings
import android.speech.tts.TextToSpeech
import android.webkit.JavascriptInterface
import androidx.core.content.ContextCompat
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

class PiyuAndroidBridge(private val context: Context) : TextToSpeech.OnInitListener {

    private var tts: TextToSpeech? = TextToSpeech(context.applicationContext, this)
    private var ttsReady = false
    private val prefs = context.getSharedPreferences("piyu_prefs", Context.MODE_PRIVATE)

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            tts?.language = Locale("hi", "IN")
            ttsReady = true
        }
    }

    fun release() {
        tts?.stop()
        tts?.shutdown()
        tts = null
    }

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
                .put("message", "Could not open WhatsApp: ${e.message}").toString()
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
            "calendar" to "com.google.android.calendar",
            "calculator" to "com.google.android.calculator"
        )
        return try {
            val lower = appName.lowercase().trim()
            if (lower.contains("settings")) {
                context.startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return JSONObject().put("ok", true).put("status", "executed")
                    .put("message", "Opened Phone Settings.").toString()
            }
            if (lower.contains("camera")) {
                context.startActivity(Intent("android.media.action.IMAGE_CAPTURE").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                return JSONObject().put("ok", true).put("status", "executed")
                    .put("message", "Opened Camera.").toString()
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
            context.startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            JSONObject().put("ok", true).put("status", "executed")
                .put("message", "Opened link.").toString()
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
            // Opens dialer so user explicitly confirms placing the call
            val intent = Intent(Intent.ACTION_DIAL, Uri.parse("tel:$clean"))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("status", "executed")
                .put("message", "Opened dialer for $clean.").toString()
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
                .put("message", "Contacts permission is required.").toString()
        }
        val matches = JSONArray()
        val cursor = context.contentResolver.query(
            ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
            arrayOf(
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME,
                ContactsContract.CommonDataKinds.Phone.NUMBER
            ),
            "${ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME} LIKE ?",
            arrayOf("%$contactName%"),
            null
        )
        cursor?.use {
            while (it.moveToNext() && matches.length() < 5) {
                matches.put(JSONObject().put("name", it.getString(0)).put("phoneNumber", it.getString(1)))
            }
        }
        return when (matches.length()) {
            0 -> JSONObject().put("ok", false).put("status", "not_found")
                .put("message", "No contact found matching $contactName.").toString()
            1 -> JSONObject().put("ok", true).put("status", "confirmation_required")
                .put("message", "Found one matching contact.").put("matches", matches).toString()
            else -> JSONObject().put("ok", true).put("status", "multiple_matches")
                .put("message", "Multiple contacts matched.").put("matches", matches).toString()
        }
    }

    @JavascriptInterface
    fun getBatteryPercentage(): String {
        val batteryStatus = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryStatus?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryStatus?.getIntExtra(BatteryManager.EXTRA_SCALE, -1) ?: -1
        val status = batteryStatus?.getIntExtra(BatteryManager.EXTRA_STATUS, -1) ?: -1
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
        val pct = if (level >= 0 && scale > 0) (level * 100) / scale else -1
        return JSONObject()
            .put("ok", pct >= 0)
            .put("percent", pct)
            .put("charging", charging)
            .toString()
    }

    @JavascriptInterface
    fun getUnreadNotifications(): String {
        val enabled = Settings.Secure.getString(
            context.contentResolver,
            "enabled_notification_listeners"
        )?.contains(context.packageName) == true
        if (!enabled) {
            return JSONObject()
                .put("ok", false)
                .put("status", "permission_denied")
                .put("message", "Grant Notification Access to PIYU AI in Android Settings to read permitted notifications.")
                .put("notifications", JSONArray())
                .toString()
        }
        return JSONObject()
            .put("ok", true)
            .put("notifications", PiyuNotificationListenerService.getRecentNotificationsJson())
            .toString()
    }

    @JavascriptInterface
    fun openNotificationListenerSettings(): String {
        return try {
            context.startActivity(
                Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            )
            JSONObject().put("ok", true).put("message", "Opened Notification Access settings.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("message", "Could not open Notification Access settings.").toString()
        }
    }

    // Used ONLY for background notification / caller announcements (interactive chat uses Gemini Live)
    @JavascriptInterface
    fun speakBackgroundTts(text: String): String {
        return if (ttsReady && text.isNotBlank()) {
            tts?.speak(text.take(400), TextToSpeech.QUEUE_FLUSH, null, "piyu_bg_tts")
            JSONObject().put("ok", true).toString()
        } else {
            JSONObject().put("ok", false).put("message", "Background TTS not ready.").toString()
        }
    }

    @JavascriptInterface
    fun setCallerAnnouncementEnabled(enabled: Boolean): String {
        prefs.edit().putBoolean("caller_announcement_enabled", enabled).apply()
        return JSONObject().put("ok", true).put("enabled", enabled).toString()
    }

    @JavascriptInterface
    fun scheduleNativeReminder(id: String, title: String, body: String, timestampMs: Long): String {
        if (timestampMs <= System.currentTimeMillis()) {
            return JSONObject().put("ok", false).put("message", "Reminder time must be in the future.").toString()
        }
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, PiyuReminderReceiver::class.java).apply {
            putExtra("title", title)
            putExtra("body", body)
            putExtra("id", id)
        }
        val pending = PendingIntent.getBroadcast(
            context,
            id.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timestampMs, pending)
            } else {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, timestampMs, pending)
            }
            JSONObject().put("ok", true).put("message", "Scheduled native Android reminder.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("message", "Could not schedule reminder: ${e.message}").toString()
        }
    }

    @JavascriptInterface
    fun scheduleWakeUpGreeting(enabled: Boolean, hour: Int, minute: Int): String {
        val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val intent = Intent(context, PiyuReminderReceiver::class.java).apply {
            putExtra("title", "Good morning! Uth jao sleepyhead ☀️")
            putExtra("body", "Piyu tumhe good morning bol rahi hai! Aaj ka din awesome banate hain ❤️")
            putExtra("id", "piyu_daily_wakeup")
            putExtra("repeatDaily", true)
            putExtra("hour", hour)
            putExtra("minute", minute)
        }
        val pending = PendingIntent.getBroadcast(
            context,
            7701,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
        if (!enabled) {
            alarmManager.cancel(pending)
            return JSONObject().put("ok", true).put("message", "Wake-up greeting cancelled.").toString()
        }
        val cal = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour.coerceIn(0, 23))
            set(Calendar.MINUTE, minute.coerceIn(0, 59))
            set(Calendar.SECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cal.timeInMillis, pending)
        return JSONObject().put("ok", true).put("message", "Wake-up greeting scheduled.").toString()
    }

    @JavascriptInterface
    fun openBatteryOptimizationSettings(): String {
        return try {
            val pm = context.getSystemService(Context.POWER_SERVICE) as PowerManager
            val intent = if (!pm.isIgnoringBatteryOptimizations(context.packageName)) {
                Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)
            } else {
                Intent(Settings.ACTION_BATTERY_SAVER_SETTINGS)
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            context.startActivity(intent)
            JSONObject().put("ok", true).put("message", "Opened battery optimization settings.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("message", "Could not open battery settings.").toString()
        }
    }

    @JavascriptInterface
    fun hasOverlayPermission(): Boolean = Settings.canDrawOverlays(context)

    @JavascriptInterface
    fun requestOverlayPermission(): String {
        return try {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${context.packageName}")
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
            context.startForegroundService(Intent(context, PiyuFloatingBubbleService::class.java))
            JSONObject().put("ok", true).put("message", "Floating bubble started.").toString()
        } else {
            context.stopService(Intent(context, PiyuFloatingBubbleService::class.java))
            JSONObject().put("ok", true).put("message", "Floating bubble stopped.").toString()
        }
    }

    @JavascriptInterface
    fun startBackgroundCompanion(): String {
        return try {
            context.startForegroundService(
                Intent(context, PiyuCompanionService::class.java)
                    .setAction(PiyuCompanionService.ACTION_START_COMPANION)
            )
            JSONObject().put("ok", true).put("message", "Background companion started.").toString()
        } catch (e: Exception) {
            JSONObject().put("ok", false).put("message", e.message ?: "Failed to start service.").toString()
        }
    }

    @JavascriptInterface
    fun stopBackgroundCompanion(): String {
        context.stopService(Intent(context, PiyuCompanionService::class.java))
        return JSONObject().put("ok", true).put("message", "Background companion stopped.").toString()
    }

    @JavascriptInterface
    fun startVoiceForegroundService(statusText: String?): String {
        val intent = Intent(context, PiyuCompanionService::class.java).apply {
            action = PiyuCompanionService.ACTION_VOICE_ACTIVE
            putExtra("status", statusText ?: "Mic active — talking with Piyu")
        }
        context.startForegroundService(intent)
        return JSONObject().put("ok", true).toString()
    }

    @JavascriptInterface
    fun pauseVoiceForegroundService(): String {
        context.startService(
            Intent(context, PiyuCompanionService::class.java)
                .setAction(PiyuCompanionService.ACTION_VOICE_PAUSE)
        )
        return JSONObject().put("ok", true).toString()
    }

    @JavascriptInterface
    fun resumeVoiceForegroundService(): String {
        context.startService(
            Intent(context, PiyuCompanionService::class.java)
                .setAction(PiyuCompanionService.ACTION_VOICE_RESUME)
        )
        return JSONObject().put("ok", true).toString()
    }

    @JavascriptInterface
    fun stopVoiceForegroundService(): String {
        context.startService(
            Intent(context, PiyuCompanionService::class.java)
                .setAction(PiyuCompanionService.ACTION_VOICE_STOP)
        )
        return JSONObject().put("ok", true).toString()
    }
}
