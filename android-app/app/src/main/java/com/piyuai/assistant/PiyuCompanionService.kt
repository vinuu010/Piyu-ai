package com.piyuai.assistant

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat

class PiyuCompanionService : Service() {

    companion object {
        const val CHANNEL_ID = "piyu_companion_channel"
        const val NOTIF_ID = 1042
        const val ACTION_START_COMPANION = "com.piyuai.START_COMPANION"
        const val ACTION_VOICE_ACTIVE = "com.piyuai.VOICE_ACTIVE"
        const val ACTION_VOICE_PAUSE = "com.piyuai.VOICE_PAUSE"
        const val ACTION_VOICE_RESUME = "com.piyuai.VOICE_RESUME"
        const val ACTION_VOICE_STOP = "com.piyuai.VOICE_STOP"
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
                updateNotification("Voice paused — tap Resume anytime")
                sendBroadcast(Intent("com.piyuai.BRIDGE_VOICE_PAUSE").setPackage(packageName))
            }
            ACTION_VOICE_RESUME -> {
                voicePaused = false
                updateNotification("Mic active — talking with Piyu")
                sendBroadcast(Intent("com.piyuai.BRIDGE_VOICE_RESUME").setPackage(packageName))
            }
            ACTION_VOICE_STOP -> {
                voiceActive = false
                voicePaused = false
                sendBroadcast(Intent("com.piyuai.BRIDGE_VOICE_STOP").setPackage(packageName))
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
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val type = if (includeMicType) {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            } else {
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            }
            startForeground(NOTIF_ID, notification, type)
        } else {
            startForeground(NOTIF_ID, notification)
        }
    }

    private fun updateNotification(text: String) {
        getSystemService(NotificationManager::class.java).notify(NOTIF_ID, buildNotification(text))
    }

    private fun buildNotification(text: String): Notification {
        val launchIntent = packageManager.getLaunchIntentForPackage(packageName)
        val contentPending = PendingIntent.getActivity(
            this, 0, launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_launcher_piyu)
            .setContentTitle("PIYU AI")
            .setContentText(text)
            .setOngoing(true)
            .setContentIntent(contentPending)
            .setPriority(NotificationCompat.PRIORITY_LOW)

        if (voiceActive) {
            val toggleAction = if (voicePaused) ACTION_VOICE_RESUME else ACTION_VOICE_PAUSE
            val toggleLabel = if (voicePaused) "Resume" else "Pause"
            val togglePending = PendingIntent.getService(
                this, 1, Intent(this, PiyuCompanionService::class.java).setAction(toggleAction),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val stopPending = PendingIntent.getService(
                this, 2, Intent(this, PiyuCompanionService::class.java).setAction(ACTION_VOICE_STOP),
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
                description = "Active voice conversation and companion controls"
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
