# PIYU AI — Android APK Project

This directory contains a complete, policy-compliant Kotlin Android Studio wrapper for **PIYU AI**.

## Security Rules
- **Never put `GEMINI_API_KEY` inside this APK.**
- Deploy the PIYU AI web + Express server over HTTPS (for example, your Cloud Run URL).
- Open `app/build.gradle.kts` and replace:
  ```kotlin
  "\"https://YOUR_DEPLOYED_PIYU_AI_URL\""
  ```
  with your live HTTPS deployment URL.

## Open in Android Studio
1. Open Android Studio → **File → Open** → select this `android-app` folder.
2. Let Gradle sync (JDK 17, Android SDK 35 required).
3. Wait for sync to finish without errors.

## Build Debug APK
```bash
cd android-app
./gradlew assembleDebug
```
Output APK:
`app/build/outputs/apk/debug/app-debug.apk`

## Build Signed Release APK
1. Generate a keystore once (keep it private, never commit it):
   ```bash
   keytool -genkey -v -keystore piyu-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias piyu
   ```
2. In Android Studio: **Build → Generate Signed Bundle / APK… → APK**.
3. Select `piyu-release.jks`, enter passwords, choose `release`, and build.
4. Output APK: `app/release/app-release.apk`.

## Install on an Android Phone
1. Copy `app-debug.apk` (or signed `app-release.apk`) to your phone.
2. Enable **Install unknown apps** for your file manager/browser if prompted.
3. Tap the APK to install **PIYU AI**.
4. Grant optional permissions **only** when you want each feature:
   - **Microphone** — required for Gemini Live voice conversations (never hidden or always-on).
   - **Notifications** — required for reminders, wake-up greetings, and Pause/Resume/Stop voice controls.
   - **Display over other apps** — optional for the system floating bubble.
   - **Notification Access** — optional so Piyu can read permitted message notifications aloud.
   - **Contacts + Phone State** — optional for incoming caller name announcements and contact lookup.

## Android Battery Optimization & Background Limits
Android (especially OEM skins like MIUI/HyperOS, ColorOS, OneUI, and Realme UI) aggressively kills background services during **Doze mode** to save battery:
- Background voice only continues while a user-initiated **Foreground Service** notification is visible.
- Hidden microphone recording or silent background wake-word listening is **intentionally disabled** for privacy and Android policy compliance.
- If reminders or active companion services stop after minimizing, open **PIYU AI → Settings → Battery Optimization** (or Android Settings → Apps → PIYU AI → Battery → **Unrestricted**).
- Note: Do not claim background features work on a phone until you build and test the APK on a real physical Android device.
