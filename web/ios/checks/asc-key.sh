#!/bin/bash
# Schreibt den App-Store-Connect-Schlüssel aus $ASC_KEY_P8 als sauberes PEM nach $1. Xcode lehnt ihn sonst ab
# („invalidPEMDocument“), wenn beim Einfügen ins Secret Zeilenumbrüche oder die BEGIN-/END-Zeilen verloren gingen.
# Gibt nie Inhalt aus, nur ob der Schlüssel lesbar ist.
set -euo pipefail
umask 077
body=$(printf '%s' "${ASC_KEY_P8:-}" | sed -E -e 's/\\n/ /g' -e 's/-*(BEGIN|END) PRIVATE KEY-*//g' | tr -cd 'A-Za-z0-9+/=')
{
	echo '-----BEGIN PRIVATE KEY-----'
	printf '%s\n' "$body" | fold -w 64
	echo '-----END PRIVATE KEY-----'
} > "$1"
if ! openssl pkey -in "$1" -noout 2>/dev/null; then
	rm -f "$1"
	echo '::error::ASC_KEY_P8 ist kein lesbarer Schlüssel. Den ganzen Inhalt der .p8-Datei neu ins Secret einfügen, samt den Zeilen BEGIN und END.'
	exit 1
fi
echo 'ASC_KEY_P8: Schlüssel lesbar'
