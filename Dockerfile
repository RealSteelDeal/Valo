# Basis-Images mit Digest: gebaut wird immer aus genau diesen, Dependabot hebt Version und Digest gemeinsam an
# 1) Frontend bauen (statische PWA)
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS web
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npm run build
ARG GIT_SHA=dev
RUN printf '{"sha":"%s"}\n' "$GIT_SHA" > build/version.json

# 2) PocketBase als Go-Programm (offizielle Version + Push-Versand), Version in backend/go.mod
FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS pb
WORKDIR /src
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
RUN CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/pocketbase .

# 3) Laufzeit: Binary, Migrationen, gebautes Frontend
FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e
# Sicherheitsupdates der Basis bei jedem Bau (Trivy prüft das fertige Image). Eigener Nutzer ohne Anmeldung mit
# fester Nummer: Der Server läuft nicht als root (backend/pocketbase.sh gibt die Rechte beim Start ab).
RUN apk upgrade --no-cache && apk add --no-cache ca-certificates wget su-exec \
    && adduser -D -H -u 10001 -s /sbin/nologin valo
COPY --from=pb /out/pocketbase /pb/pocketbase-bin
COPY --chmod=755 backend/pocketbase.sh /pb/pocketbase
COPY backend/pb_migrations /pb/pb_migrations
COPY --from=web /app/build /pb/pb_public
VOLUME /pb/pb_data
EXPOSE 8090
# start-period: lange Migrationen beim Start zählen nicht als „unhealthy“
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1
CMD ["/pb/pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--migrationsDir=/pb/pb_migrations", "--publicDir=/pb/pb_public", "--automigrate=false"]
