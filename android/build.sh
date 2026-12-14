#!/bin/bash
set -eu
cd "$(dirname "$0")"
out="$PWD/../build/apk"
tools="$ANDROID_HOME/build-tools/35.0.0"
jar="$ANDROID_HOME/platforms/android-36/android.jar"
mode=${1:-debug}
root="$out"
mkdir -p "$root"
out=$(mktemp -d "$root/tmp.XXXXXX")
trap 'rm -rf "$out"' EXIT
mkdir -p "$out/journal" "$out/classes"
cp AndroidManifest.xml Main.java Cloud.java "$out/"
if [ -n "${FIREBASE_PROJECT:-}" ]; then
  [[ "$FIREBASE_PROJECT" =~ ^[a-z][a-z0-9-]{4,29}$ && "$FIREBASE_PUBLIC_KEY" =~ ^[a-zA-Z0-9_-]{30,80}$ ]] || exit 2
  sed -i.bak "s/__PROJECT__/$FIREBASE_PROJECT/;s/__PUBLIC_KEY__/$FIREBASE_PUBLIC_KEY/" "$out/Cloud.java"
fi
if [ "$mode" = qa ]; then
  sed -i.bak 's/package="app.newyou.journal"/package="app.newyou.journal.qa"/;s/android:name="\./android:name="app.newyou.journal./g;s/label="NEW YOU"/label="NEW YOU QA"/' "$out/AndroidManifest.xml"
  sed -i.bak 's/v.evaluateJavascript(REFRESH,null);/v.evaluateJavascript(REFRESH,null); QA.run(Main.this,v);/' "$out/Main.java"
  cp QA.java CloudTest.java ScreenTest.java "$out/"
  sed -i.bak 's/<application /<application android:debuggable="true" /' "$out/AndroidManifest.xml"
fi
cp ../style.css ../model.js journal.css mobile.css stats.js coach.js learning.js reference.js reference.css journal.js "$out/journal/"
cp journal.html "$out/journal/index.html"
"$tools/aapt2" compile --dir res -o "$out/res.zip"
"$tools/aapt2" link -I "$jar" --manifest "$out/AndroidManifest.xml" -A "$out/journal" -o "$out/raw.apk" "$out/res.zip"
javac --release 8 -cp "$jar" -d "$out/classes" "$out"/*.java Reminder.java
"$tools/d8" --lib "$jar" --min-api 26 --output "$out" "$out"/classes/app/newyou/journal/*.class
(cd "$out" && zip -q raw.apk classes.dex)
"$tools/zipalign" -f 4 "$out/raw.apk" "$out/aligned.apk"
if [ "$mode" = release ]; then
  umask 077
  dir="$root/../signing"
  mkdir -p "$dir"
  if [ ! -e "$dir/upload.p12" ] && [ ! -e "$dir/pass" ]; then
    openssl rand -hex 32 > "$dir/pass"
    keytool -genkeypair -keystore "$dir/upload.p12" -storepass:file "$dir/pass" -alias upload -dname "CN=NEW YOU Upload" -keyalg RSA -keysize 3072 -validity 12000
  fi
  name=../build/NEW-YOU-0.8-release
  "$tools/apksigner" sign --ks "$dir/upload.p12" --ks-pass "file:$dir/pass" --out "$name.apk" "$out/aligned.apk"
  "$tools/apksigner" verify --verbose "$name.apk"
  "$tools/aapt2" link --proto-format -I "$jar" --manifest AndroidManifest.xml -A "$out/journal" -o "$out/proto.zip" "$out/res.zip"
  (cd "$out" && mkdir module && cd module && unzip -q ../proto.zip && mkdir manifest dex && mv AndroidManifest.xml manifest/ && cp ../classes.dex dex/ && zip -qr ../base.zip .)
  bundle(){ java -cp "$BUNDLE_CP" com.android.tools.build.bundletool.BundleToolMain "$@"; }
  bundle build-bundle --modules="$out/base.zip" --output="$out/app.aab"
  jarsigner -keystore "$dir/upload.p12" -storepass:file "$dir/pass" "$out/app.aab" upload
  bundle validate --bundle="$out/app.aab"
  jarsigner -verify "$out/app.aab" | grep 'jar verified'
  cp "$out/app.aab" "$name.aab"
  exit
fi
name=../build/NEW-YOU-0.8
if [ "$mode" = qa ]; then name="$root/qa"; fi
if [ ! -f "$root/debug.jks" ]; then
keytool -genkeypair -keystore "$root/debug.jks" -storepass android -keypass android -alias androiddebugkey -dname "CN=Android Debug" -keyalg RSA -validity 10000
fi
"$tools/apksigner" sign --ks "$root/debug.jks" --ks-pass pass:android --out "$name.apk" "$out/aligned.apk"
"$tools/apksigner" verify --verbose "$name.apk"
