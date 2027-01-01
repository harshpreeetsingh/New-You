<img src="android/res/drawable-nodpi/new_you.png" width="100" alt="NEW YOU">

# NEW YOU

[![Download latest APK](https://img.shields.io/badge/Download_Latest_APK-176B47?style=for-the-badge&logo=android&logoColor=white)](https://github.com/harshpreeetsingh/new-you/releases/latest/download/NEW-YOU.apk)
<!-- Include NEW-YOU.apk in each new release to keep this button working. -->

NEW YOU is an Android habit journal. You keep a list of habits to stop or start, record a daily win or setback, and review streaks, time reclaimed, and replacement actions. Reminders, quiet hours, and coaching stay on the device. Optional cloud backup is encrypted before upload.

![Example showing how to change a bedtime routine](.github/demo.svg)

A typical loop is: replace bedtime scrolling with five pages of reading, check in the next day, then adjust the target if the replacement is too hard or too easy.

[Project banner](.github/banner.png) · [Portfolio](https://harshpreeetsingh.github.io/Fieldwork/portfolio.html)

## Why this exists

Mass-market habit apps often hide the journal behind accounts, feeds, or generic streak counters. This project keeps the record local, lets a setback stay visible, and uses the same check-in history for reminders and weekly review.

## Run locally

Use JDK 17, Android SDK Platform 36, Build Tools 35.0.0, Bash, zip and unzip. Set `ANDROID_HOME` to the SDK directory and put the JDK tools on `PATH`. Run these commands from the repository root.

```sh
npm install
npm test
npm run lint
bash android/build.sh debug
adb install -r build/NEW-YOU-0.8.apk
```

The journal UI lives in `android/journal.html` and is packed into the APK as a WebView. The app runs offline by default. Use a fresh emulator if a previous install was signed with a different certificate. Uninstalling clears local data.

GitHub Actions runs lint, the Node tests, and a debug APK build.

## Design decisions

- Habit records, charts, and coaching rules are JavaScript. `android/Main.java` hosts them in a WebView with file and network loads blocked.
- `android/stats.js` scores only logged habits, leaves unlogged days blank, and keeps streak math on calendar dates so daylight-saving changes do not shift a day.
- `android/coach.js` and `android/learning.js` choose replacement actions and reminder text from local names, triggers, and check-ins. There is no model request.
- `android/Reminder.java` schedules practice, evening check-in, and report notifications, and skips them during quiet hours.
- `android/Cloud.java` is unused unless `FIREBASE_PROJECT` and `FIREBASE_PUBLIC_KEY` are set at build time. Backups use a separate passphrase and AES-GCM.

## Optional encrypted backups

Use your own Firebase project with email and password authentication and Firestore. Review and deploy `android/firestore.rules` before enabling sync. Set `FIREBASE_PROJECT` and `FIREBASE_PUBLIC_KEY` to your Firebase project ID and client API key before building. Only use client configuration. Never commit credentials or signing material.

Manual uploads use a separate encryption passphrase. Keep it safe, as password reset cannot recover it. Restoring replaces local entries and disables reminders. Cloud account deletion and local journal erasure are separate actions.

## Release builds

Set `BUNDLE_CP` to the bundletool standalone JAR and run `bash android/build.sh release`. Back up the generated signing material under `build/signing` privately before cleaning the build directory.

## Limitations

- Coaching is rule-based. It does not diagnose addiction or replace clinical care.
- Risk windows need at least seven check-ins and both wins and setbacks.
- Exact alarm timing is not guaranteed; Android may delay `setAndAllowWhileIdle` reminders.
- The WebView journal is not a standalone website in this repository. Open it through the APK.
- Losing the backup passphrase makes a cloud snapshot unreadable.

## Community

[Join the Discord](https://discord.gg/yzRuSd8bgT) for setup help, troubleshooting and ideas. Mention **New-You** in **#app-support**. Use GitHub Issues for reproducible bugs and report security concerns privately.
