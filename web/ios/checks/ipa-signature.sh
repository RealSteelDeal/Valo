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
for bundle in "$app" "$app/PlugIns/ValoWidgets.appex" "$app/PlugIns/ValoNotify.appex"; do
	codesign --verify --strict "$bundle"
	need "$bundle" '<string>group.at.schuetters.trainingslog</string>'
done
need "$app" 'com.apple.developer.healthkit'
need "$app" '<string>webcredentials:training.schuetters.at</string>'
need "$app" '<string>production</string>'
rm -rf "$dir"
exit $fail
