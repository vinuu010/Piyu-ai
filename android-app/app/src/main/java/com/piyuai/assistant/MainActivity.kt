package com.piyuai.assistant

import android.Manifest
import android.annotation.SuppressLint
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var bridge: PiyuAndroidBridge

    private val voiceControlReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val action = when (intent?.action) {
                "com.piyuai.BRIDGE_VOICE_PAUSE" -> "pause"
                "com.piyuai.BRIDGE_VOICE_RESUME" -> "resume"
                "com.piyuai.BRIDGE_VOICE_STOP" -> "stop"
                else -> return
            }
            webView.post {
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('piyu-native-voice', { detail: '$action' }));",
                    null
                )
            }
        }
    }

    private val permissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { /* Permissions handled cleanly at call time by PiyuAndroidBridge */ }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        bridge = PiyuAndroidBridge(this)

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            userAgentString = "$userAgentString PiyuAI-Android/1.0"
        }

        // Expose bridge under both PiyuAndroid and legacy alias ZoyaAndroid for compatibility
        webView.addJavascriptInterface(bridge, "PiyuAndroid")
        webView.addJavascriptInterface(bridge, "ZoyaAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val url = request?.url ?: return false
                val host = url.host ?: return false
                // Open external non-backend links safely in external browser
                val backendHost = android.net.Uri.parse(BuildConfig.PIYU_BACKEND_URL).host
                return if (backendHost != null && host != backendHost && (url.scheme == "https" || url.scheme == "http")) {
                    startActivity(Intent(Intent.ACTION_VIEW, url))
                    true
                } else {
                    false
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onPermissionRequest(request: PermissionRequest?) {
                // Only grant microphone when Android RECORD_AUDIO is explicitly allowed
                request?.let { req ->
                    val audioRequested = req.resources.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)
                    val audioGranted = ContextCompat.checkSelfPermission(
                        this@MainActivity,
                        Manifest.permission.RECORD_AUDIO
                    ) == PackageManager.PERMISSION_GRANTED

                    if (audioRequested && audioGranted) {
                        req.grant(arrayOf(PermissionRequest.RESOURCE_AUDIO_CAPTURE))
                    } else {
                        req.deny()
                    }
                }
            }
        }

        requestInitialRuntimePermissions()
        registerVoiceControlReceiver()

        // Never embed GEMINI_API_KEY inside the APK — load your deployed HTTPS PIYU AI backend
        webView.loadUrl(BuildConfig.PIYU_BACKEND_URL)
    }

    private fun requestInitialRuntimePermissions() {
        val needed = mutableListOf<String>()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            needed.add(Manifest.permission.RECORD_AUDIO)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            needed.add(Manifest.permission.POST_NOTIFICATIONS)
        }
        if (needed.isNotEmpty()) {
            permissionLauncher.launch(needed.toTypedArray())
        }
    }

    private fun registerVoiceControlReceiver() {
        val filter = IntentFilter().apply {
            addAction("com.piyuai.BRIDGE_VOICE_PAUSE")
            addAction("com.piyuai.BRIDGE_VOICE_RESUME")
            addAction("com.piyuai.BRIDGE_VOICE_STOP")
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(voiceControlReceiver, filter, RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("UnspecifiedRegisterReceiverFlag")
            registerReceiver(voiceControlReceiver, filter)
        }
    }

    override fun onDestroy() {
        try {
            unregisterReceiver(voiceControlReceiver)
        } catch (_: Exception) {
            // Already unregistered
        }
        bridge.release()
        webView.destroy()
        super.onDestroy()
    }
}
