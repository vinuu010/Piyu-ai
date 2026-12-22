# Keep JavascriptInterface methods safe under R8 minification
-keepclassmembers class com.piyuai.assistant.PiyuAndroidBridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*,JavascriptInterface
