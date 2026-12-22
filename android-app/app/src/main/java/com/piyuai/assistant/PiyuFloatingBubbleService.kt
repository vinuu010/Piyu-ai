package com.piyuai.assistant

import android.app.Service
import android.content.Intent
import android.graphics.PixelFormat
import android.os.Build
import android.os.IBinder
import android.provider.Settings
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import androidx.core.app.NotificationCompat
import kotlin.math.abs

class PiyuFloatingBubbleService : Service() {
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
                NotificationCompat.Builder(this, PiyuCompanionService.CHANNEL_ID)
                    .setSmallIcon(R.drawable.ic_launcher_piyu)
                    .setContentTitle("PIYU AI Bubble")
                    .setContentText("Tap bubble to open Piyu · Disable anytime in Settings")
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
            setImageResource(R.drawable.ic_launcher_piyu)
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

        var startX = 0
        var startY = 0
        var touchX = 0f
        var touchY = 0f
        avatar.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    startX = params.x
                    startY = params.y
                    touchX = event.rawX
                    touchY = event.rawY
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    params.x = startX + (event.rawX - touchX).toInt()
                    params.y = startY + (event.rawY - touchY).toInt()
                    windowManager?.updateViewLayout(avatar, params)
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (abs(event.rawX - touchX) < 12 && abs(event.rawY - touchY) < 12) {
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
}
