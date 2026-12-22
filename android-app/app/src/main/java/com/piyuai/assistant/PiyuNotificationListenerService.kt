package com.piyuai.assistant

import android.app.Notification
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Opt-in NotificationListenerService.
 * Android only binds this service after the user explicitly enables "PIYU AI Notification Reader"
 * inside Android Settings > Notification Access.
 */
class PiyuNotificationListenerService : NotificationListenerService() {

    companion object {
        private const val MAX_ITEMS = 12
        private val recentItems = CopyOnWriteArrayList<JSONObject>()

        fun getRecentNotificationsJson(): JSONArray {
            val arr = JSONArray()
            recentItems.forEach { arr.put(it) }
            return arr
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        sbn ?: return
        if (sbn.packageName == packageName) return
        val extras = sbn.notification?.extras ?: return
        val title = extras.getString(Notification.EXTRA_TITLE)?.take(100) ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.take(240) ?: ""
        if (title.isBlank() && text.isBlank()) return

        val appName = try {
            packageManager.getApplicationLabel(
                packageManager.getApplicationInfo(sbn.packageName, 0)
            ).toString()
        } catch (_: Exception) {
            sbn.packageName
        }

        val entry = JSONObject()
            .put("app", appName)
            .put("title", title)
            .put("text", text)
            .put("postedAt", sbn.postTime)

        recentItems.add(0, entry)
        while (recentItems.size > MAX_ITEMS) {
            recentItems.removeAt(recentItems.lastIndex)
        }
    }
}
