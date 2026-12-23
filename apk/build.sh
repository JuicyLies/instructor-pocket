#!/usr/bin/env bash
# Builds PocketInstructor.apk from the web files. Needs JDK 17+, Android build-tools and a platform.
#   ANDROID_SDK=... JAVA_BIN=... KEYSTORE=... KEYPASS_FILE=... bash apk/build.sh <versionCode> <versionName>
set -euo pipefail
cd "$(dirname "$0")/.."
BT="$ANDROID_SDK/build-tools/36.0.0"
JAR="$ANDROID_SDK/platforms/android-37.0/android.jar"
OUT=apk/out
rm -rf "$OUT" && mkdir -p "$OUT/assets" "$OUT/res/drawable" "$OUT/classes" "$OUT/dex"
cp index.html style.css content.js quiz.js train.js app.js manifest.webmanifest icon-*.png "$OUT/assets/"
cp icon-192.png "$OUT/res/drawable/icon.png"
"$BT/aapt2" compile --dir "$OUT/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" --manifest apk/AndroidManifest.xml -A "$OUT/assets" \
  --min-sdk-version 24 --target-sdk-version 34 --version-code "$1" --version-name "$2" "$OUT/res.zip"
"$JAVA_BIN/javac" -nowarn --release 11 -classpath "$JAR" -d "$OUT/classes" apk/src/app/pocket/instructor/*.java
"$JAVA_BIN/java" -cp "$BT/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 24 --lib "$JAR" --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
(cd "$OUT/dex" && "$JAVA_BIN/jar" uf ../base.apk classes.dex)
"$BT/zipalign" -f -p 4 "$OUT/base.apk" "$OUT/aligned.apk"
"$JAVA_BIN/java" -jar "$BT/lib/apksigner.jar" sign --ks "$KEYSTORE" --ks-pass "file:$KEYPASS_FILE" --out "$OUT/PocketInstructor.apk" "$OUT/aligned.apk"
"$JAVA_BIN/java" -jar "$BT/lib/apksigner.jar" verify "$OUT/PocketInstructor.apk"
ls -l "$OUT/PocketInstructor.apk"
