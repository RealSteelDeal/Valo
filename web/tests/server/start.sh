#!/bin/sh
# Echter Go-Server mit leerer Datenbank und dem gebauten Frontend (web/build) für tests/server (npm run test:server).
set -e
cd "$(dirname "$0")/../../../backend"
DIR=$(mktemp -d)
trap 'rm -rf "$DIR"' EXIT
go build -o "$DIR/valo" .
"$DIR/valo" superuser upsert server@example.com Server-Passwort-123 --dir "$DIR/pb_data" --migrationsDir pb_migrations
echo "$DIR/pb_data" > ../web/tests/server/.data
"$DIR/valo" serve --http 127.0.0.1:8091 --dir "$DIR/pb_data" --migrationsDir pb_migrations --publicDir ../web/build &
PID=$!
trap 'kill $PID 2>/dev/null; wait $PID 2>/dev/null; rm -rf "$DIR" ../web/tests/server/.data' EXIT
trap 'exit 0' TERM INT
wait $PID
