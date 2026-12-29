<img src="android/res/drawable-nodpi/new_you.png" width="100" alt="NEW YOU">

# NEW YOU

[![Download latest APK](https://img.shields.io/badge/Download_Latest_APK-176B47?style=for-the-badge&logo=android&logoColor=white)](https://github.com/harshpreeetsingh/new-you/releases/latest/download/NEW-YOU.apk)
<!-- Include NEW-YOU.apk in each new release to keep this button working. -->

An Android habit journal with daily check-ins, replacement habits, progress charts and on-device coaching. Configure reminders and quiet hours, review setbacks and track the time you reclaim.

![Example showing how to change a bedtime routine](.github/demo.svg)

Try replacing bedtime scrolling with five pages of reading. Record what happened at your next check-in. After a few days, review the chart and adjust the target if five pages feels too ambitious.

[Project banner](.github/banner.png) · [Portfolio](https://harshpreeetsingh.github.io/Fieldwork/portfolio.html)

## Run locally

Use JDK 17, Android SDK Platform 36, Build Tools 35.0.0, Bash, zip and unzip. Set ANDROID_HOME to the SDK directory and put the JDK tools on PATH. Run these commands from the repository root.

```sh
node --test android/*.test.cjs
bash android/build.sh debug
adb install -r build/NEW-YOU-0.8.apk
```

The app runs offline by default. Use a fresh emulator for testing if you already have a copy with a different signing certificate. Uninstalling clears local data.

## Optional encrypted backups

Use your own Firebase project with email and password authentication and Firestore. Review and deploy android/firestore.rules before enabling sync. Set FIREBASE_PROJECT and FIREBASE_PUBLIC_KEY to your Firebase project ID and client API key before building. Only use client configuration. Never commit credentials or signing material.

Manual uploads use a separate encryption passphrase. Keep it safe, as password reset cannot recover it. Restoring replaces local entries and disables reminders. Cloud account deletion and local journal erasure are separate actions.

## Release builds

Set BUNDLE_CP to the bundletool standalone JAR and run bash android/build.sh release. Back up the generated signing material under build/signing privately before cleaning the build directory.

## Community

[Join the Discord](https://discord.gg/yzRuSd8bgT) for setup help, troubleshooting and ideas. Mention **New-You** in **#app-support**. Use GitHub Issues for reproducible bugs and report security concerns privately.
