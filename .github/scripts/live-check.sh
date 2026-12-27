#!/usr/bin/env bash
# Wartet, bis APP_URL den Commit $1 ausliefert, und prüft dann /api/about.
# Ende: 0 = live und in Ordnung, 1 = alte Version läuft weiter oder /api/about weicht ab,
#       3 = von diesem Rechner kam nie eine Verbindung zustande (sagt nichts über den Server; der Aufrufer
#           wiederholt die Prüfung auf einem anderen Rechner).
set -uo pipefail

sha=$1
url=${APP_URL:?}
tries=${TRIES:-40}             # à 15 s Pause: rund 10 Minuten
connect_tries=${CONNECT_TRIES:-9} # ohne jede Antwort: rund 3 Minuten, ein Neustart des Containers ist längst vorbei
pause=${PAUSE:-15}
body=$(mktemp)
trap 'rm -f "$body"' EXIT

# Antwort nach $body, HTTP-Status auf die Ausgabe (000 = keine Verbindung). Jede Anfrage mit Zeitlimit: ohne hing der
# Schritt am 13. 12. 2026 zweimal über eine Stunde.
fetch() { : > "$body"; curl -s --connect-timeout 5 --max-time 10 -o "$body" -w '%{http_code}' "$url$1"; }

reached=0
version=
for ((i = 1; i <= tries; i++)); do
	status=$(fetch "/version.json?t=$(date +%s)")
	if [ "$status" != 000 ]; then
		reached=1
		[ "$status" = 200 ] && version=$(jq -r .sha "$body" 2>/dev/null)
		[ "$version" = "$sha" ] && break
	elif [ $reached = 0 ] && [ "$i" -ge "$connect_tries" ]; then
		echo "Keine Verbindung zu $url nach $i Versuchen."
		exit 3
	fi
	sleep "$pause"
done
if [ "$version" != "$sha" ]; then
	echo "::error::Nach $tries Versuchen läuft noch Version '${version:-unbekannt}' statt $sha (vorher live: ${PREV:-unbekannt})."
	exit 1
fi
echo "Live: $version"

for ((i = 1; i <= 3; i++)); do
	status=$(fetch /api/about)
	[ "$status" = 200 ] && break
	sleep "$pause"
done
jq '{operator_ok, ip_header, version}' "$body" || true
if ! jq -e --arg sha "$sha" '.operator_ok == true and .ip_header == true and .version == $sha' "$body" >/dev/null; then
	echo "::error::/api/about weicht ab (Status $status): operator_ok und ip_header müssen true sein, version der Commit. Ohne ip_header zählen die Limits je IP falsch, ohne operator_ok sind Einladungen gesperrt."
	exit 1
fi
