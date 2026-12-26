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
# Umlaute im Zertifikatsnamen: nur die Bytefolge benennen, nie den Namen.
(cd "$dir" && codesign -d --extract-certificates="$dir/cert" "$app" 2>/dev/null)
codesign -d -r- "$app" > "$dir/requirement" 2>/dev/null
python3 - "$dir/cert0" "$dir/requirement" <<'PY'
import re, sys
for label, path in (('Zertifikat', sys.argv[1]), ('Bedingung', sys.argv[2])):
    data = open(path, 'rb').read()
    # codesign schreibt Werte mit Umlaut teils als Hex-Zahl
    data += b' '.join(bytes.fromhex(h.decode()) for h in re.findall(rb'0x((?:[0-9a-fA-F]{2})+)', data))
    whole = re.search(rb'[A-Za-z]\xc3[\xa4\xb6\xbc\x84\x96\x9c\x9f][a-z]', data)
    split = re.search(rb'[aouAOU]\xcc\x88[a-z]', data)
    print(f'{label}: Umlaut als ein Zeichen {bool(whole)}, zerlegt {bool(split)}')
PY
rm -rf "$dir"
exit $fail
