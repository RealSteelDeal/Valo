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
# Diagnose: warum die Bedingung nicht erfüllt ist. Nur Bytes über ASCII und Vergleiche ausgeben, nie den Namen.
codesign -d --extract-certificates="$dir/cert" "$app" 2>/dev/null
codesign -d -r- "$app" > "$dir/requirement" 2>/dev/null
codesign --verify --strict --verbose=4 "$app" 2>&1 | sed "s|$dir||g" | tail -3 || true
codesign --verify --verbose=4 -R="=anchor apple generic and certificate leaf[subject.OU] = \"$APPLE_TEAM_ID\"" "$app" 2>&1 | sed "s|$dir||g; s|$APPLE_TEAM_ID|TEAM|g" | tail -2 || true
python3 - "$dir/cert0" "$dir/requirement" <<'PY' || true
import re, sys, unicodedata
der = open(sys.argv[1], 'rb').read()
names = []
for m in re.finditer(rb'\x06\x03\x55\x04\x03(.)(.)', der, re.S):
    names.append((m.group(1)[0], der[m.end():m.end() + m.group(2)[0]]))
tag, cn = names[-1]
raw = open(sys.argv[2], 'rb').read()
m = re.search(rb'subject\.CN\]\s*(=|/\* exists \*/)?\s*("([^"]*)"|0x([0-9a-fA-F]+)|(\S+))', raw)
want = m.group(3) if m.group(3) is not None else bytes.fromhex(m.group(4).decode()) if m.group(4) else m.group(5)
high = lambda b: ' '.join(f'{x:02x}' for x in b if x > 127) or 'keine'
nfc = lambda b: unicodedata.normalize('NFC', b.decode('utf-8', 'replace'))
print(f'Zertifikat: Typ {tag:#04x}, {len(cn)} Bytes, über ASCII: {high(cn)}')
print(f'Bedingung: {len(want)} Bytes, über ASCII: {high(want)}, Hex-Form {bool(m.group(4))}')
print(f'gleich: {cn == want}, gleich nach Zusammensetzen der Umlaute: {nfc(cn) == nfc(want)}')
PY
rm -rf "$dir"
exit $fail
