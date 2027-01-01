#!/bin/bash
# Prüft die fertig signierte App ($1, .ipa): Fehlt ein Entitlement, liefe sie, aber ohne Widget-Daten, Mitteilungen,
# Health oder Passkeys – das fiele erst am iPhone auf.
set -euo pipefail
dir=$(mktemp -d)
unzip -q "$1" -d "$dir"
app="$dir/Payload/App.app"
fail=0
need() { # <Bundle> <Text in den Entitlements>
	if codesign -d --entitlements - --xml "$1" 2>/dev/null | plutil -convert xml1 -o - - | grep -qF "$2"; then
		echo "ok: $(basename "$1") $2"
	else
		echo "::error::$(basename "$1"): $2 fehlt in der Signatur"
		fail=1
	fi
}
# Zertifikat: Den Namen des Inhabers nie ausgeben, das Log ist öffentlich.
for code in "$app" "$app"/PlugIns/*.appex "$app"/Frameworks/*.framework; do
	# Seit Capacitor 9 kann der Ordner Frameworks fehlen. Fehlt eine Erweiterung, meldet es die Prüfung unten.
	[ -d "$code" ] || continue
	info=$(codesign -d -vvv -r- "$code" 2>&1)
	echo "Signatur $(basename "$code"): $(grep -E '^(Authority|CodeDirectory|Signature|Timestamp|Runtime|TeamIdentifier|# designated|designated)' <<<"$info" | sed -E 's/(Authority=[^:]*):.*/\1/; s/TeamIdentifier=(not set)?.*/TeamIdentifier=\1/; s/(leaf\[[^]]*\]) *= *"?[^ "]*.*/\1 …/' | tr '\n' ';')"
	if ! grep -qE '^Authority=(Apple|iPhone) Distribution' <<<"$info"; then
		echo "::error::$(basename "$code"): nicht mit einem Zertifikat für den App Store signiert"
		fail=1
	fi
	# Nur mit --verbose prüft codesign auch die eigene Bedingung der Signatur, wie Apple beim Upload (Fehler 90035).
	if ! codesign --verify --strict --verbose=4 "$code" 2>&1 | grep -q 'satisfies its Designated Requirement'; then
		echo "::error::$(basename "$code"): Signatur erfüllt ihre eigene Bedingung nicht"
		fail=1
	fi
done
for bundle in "$app" "$app/PlugIns/ValoWidgets.appex" "$app/PlugIns/ValoNotify.appex"; do
	need "$bundle" '<string>group.at.schuetters.trainingslog</string>'
done
need "$app" 'com.apple.developer.healthkit'
need "$app" '<string>webcredentials:training.schuetters.at</string>'
need "$app" '<string>production</string>'
rm -rf "$dir"
exit $fail
