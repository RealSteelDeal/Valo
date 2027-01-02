#!/bin/bash
# Signiert die exportierte App ($1, .ipa) neu, mit eigenem Zertifikat und einer Bedingung auf die Team-ID.
# Grund: Xcode schreibt den Namen des Zertifikats in die Signatur und zerlegt dabei Umlaute (Ü wird U + ¨). Apple vergleicht
# Byte für Byte und lehnt den Upload mit „Invalid Signature“ (90035) ab (developer.apple.com/forums/thread/843700).
# Mit dem Cloud-Zertifikat von Xcode geht das nicht, dessen Schlüssel liegt bei Apple.
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
ipa=$1
work=$(mktemp -d)
keychain="$work/valo.keychain-db"
password=$(/usr/bin/openssl rand -hex 24)
before=$(security list-keychains -d user | tr -d '" ')
cleanup() {
	# shellcheck disable=SC2086
	security list-keychains -d user -s $before || true
	security delete-keychain "$keychain" 2>/dev/null || true
	rm -rf "$work"
}
trap cleanup EXIT

unzip -q "$ipa" -d "$work/ipa"
app="$work/ipa/Payload/App.app"
id_of() { plutil -extract CFBundleIdentifier raw "$1/Info.plist"; }
bundles=("$app"/PlugIns/*.appex "$app")
identifiers=()
for bundle in "${bundles[@]}"; do identifiers+=("$(id_of "$bundle")"); done

/usr/bin/openssl req -new -newkey rsa:2048 -nodes -keyout "$work/key.pem" -out "$work/request.csr" -subj '/CN=Valo CI' 2>/dev/null
node "$here/store-certificate.mjs" "$work" "${identifiers[@]}"

/usr/bin/openssl x509 -inform DER -in "$work/distribution.cer" -out "$work/distribution.pem"
/usr/bin/openssl pkcs12 -export -inkey "$work/key.pem" -in "$work/distribution.pem" -out "$work/identity.p12" -passout "pass:$password"
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -t 3600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$work/identity.p12" -k "$keychain" -P "$password" -T /usr/bin/codesign >/dev/null
security set-key-partition-list -S apple-tool:,apple: -s -k "$password" "$keychain" >/dev/null
# shellcheck disable=SC2086
security list-keychains -d user -s "$keychain" $before
identity=$(security find-identity -v -p codesigning "$keychain" | awk '/Distribution/ { print $2; exit }')
[ -n "$identity" ] || { echo '::error::Zertifikat ist im Schlüsselbund nicht nutzbar'; exit 1; }

sign() { # <Bundle> [weitere Optionen für codesign]
	local target=$1
	shift
	codesign --force --sign "$identity" --keychain "$keychain" "$@" \
		-r "=designated => identifier \"$(id_of "$target")\" and anchor apple generic and certificate leaf[subject.OU] = \"$APPLE_TEAM_ID\"" "$target"
}
# Von innen nach außen: Jede Signatur schließt die Dateien darunter ein.
# Seit Capacitor 9 steckt alles im Programm selbst, der Ordner Frameworks kann fehlen.
for framework in "$app"/Frameworks/*.framework; do
	[ -d "$framework" ] || continue
	sign "$framework"
done
for bundle in "${bundles[@]}"; do
	codesign -d --entitlements - --xml "$bundle" > "$work/entitlements.plist" 2>/dev/null
	cp "$work/$(id_of "$bundle").mobileprovision" "$bundle/embedded.mobileprovision"
	sign "$bundle" --entitlements "$work/entitlements.plist"
done
rm "$ipa"
(cd "$work/ipa" && zip -qry "$work/App.ipa" .)
mv "$work/App.ipa" "$ipa"
echo 'App mit eigenem Zertifikat neu signiert'
