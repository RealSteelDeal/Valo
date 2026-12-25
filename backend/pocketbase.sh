#!/bin/sh
# Startet PocketBase ohne root-Rechte (Prüfung Server 23. 12. 2026, N2). Liegt im Image als /pb/pocketbase, damit auch
# `docker exec … /pb/pocketbase superuser upsert …` als Nutzer `valo` läuft und keine root-eigenen Dateien in pb_data
# hinterlässt. Gehört dort etwas nicht `valo` (erster Start nach der Umstellung, Rückweg auf ein älteres Image und
# wieder vor), stellt der Start den Besitz einmal um; ein älteres Image (root) liest die Daten weiter.
set -e
BIN=/pb/pocketbase-bin
DATA=/pb/pb_data
if [ "$(id -u)" != "0" ]; then
	exec "$BIN" "$@"
fi
if [ -e "$DATA" ] && [ -n "$(find "$DATA" ! -user valo -print -quit)" ]; then
	echo "pb_data: Besitz auf den Nutzer valo umstellen"
	# nur was nicht valo gehört; läuft der Server schon (docker exec), darf eine verschwundene Datei nicht abbrechen
	find "$DATA" ! -user valo -exec chown -h valo:valo {} + || echo "pb_data: Besitz nicht überall umgestellt" >&2
fi
exec su-exec valo:valo "$BIN" "$@"
