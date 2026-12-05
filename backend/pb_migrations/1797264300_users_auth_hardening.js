/// <reference path="../pb_data/types.d.ts" />

// Freunde-Paket F1 (docs/konzepte/freunde.md 4, 5.3, D13–D16): Anmeldung härten, bevor andere Konten dazukommen.
// • users.authAlert aus: PocketBase schickte sonst bei jedem neuen Gerät englische Mails („Acme“), sobald SMTP gesetzt
//   ist (D14). _superusers bleibt unverändert.
// • Passwort mindestens 10 Zeichen (D13); gilt nur beim Setzen, bestehende Passwörter bleiben gültig.
// • users.deleteRule null: Konten löscht nur die eigene Route mit Passwort (Konto löschen, F2), nie die Records-API.
// • Rate-Limit nur für Anmeldungen (`*:auth`, 5 je 60 s und Client-IP, G); die PocketBase-Standardregeln für Anlegen
//   und Batch würden Outbox-Uploads bremsen. Nur, wenn noch keine Rate-Limits eingeschaltet sind.
// • Sicherungen täglich 02:17, 7 behalten (D16), nur wenn noch kein Zeitplan eingetragen ist.
// Die echte Client-IP für Limits je IP setzt allein *_trusted_proxy.js (CLAUDE.md); hier nicht anfassen.
// `down` ist fest definiert (läuft in einem späteren Prozess) und nimmt Einstellungen nur zurück, solange unser Wert gilt.

const AUTH_RULE = { label: "*:auth", maxRequests: 5, duration: 60, audience: "" };
// PocketBase-Vorgabe (core/settings_model.go, 0.40.6)
const PB_RULES = [
  { label: "*:auth", maxRequests: 2, duration: 3, audience: "" },
  { label: "*:create", maxRequests: 20, duration: 5, audience: "" },
  { label: "/api/batch", maxRequests: 3, duration: 1, audience: "" },
  { label: "/api/", maxRequests: 300, duration: 10, audience: "" },
];
const BACKUP_CRON = "17 2 * * *";
const BACKUP_KEEP = 7;

function ourRateLimits(rl) {
  const r = rl.rules || [];
  return rl.enabled && r.length === 1 && r[0].label === AUTH_RULE.label && r[0].maxRequests === AUTH_RULE.maxRequests &&
    r[0].duration === AUTH_RULE.duration && (r[0].audience || "") === "";
}

migrate((app) => {
  const users = app.findCollectionByNameOrId("users");
  users.authAlert.enabled = false;
  users.fields.getByName("password").min = 10;
  users.deleteRule = null;
  app.save(users);

  const s = app.settings();
  if (!s.rateLimits.enabled) {
    s.rateLimits.enabled = true;
    s.rateLimits.rules = [AUTH_RULE];
  }
  if (!s.backups.cron) {
    s.backups.cron = BACKUP_CRON;
    s.backups.cronMaxKeep = BACKUP_KEEP;
  }
  app.save(s);
}, (app) => {
  const users = app.findCollectionByNameOrId("users");
  users.authAlert.enabled = true;
  users.fields.getByName("password").min = 8;
  users.deleteRule = "id = @request.auth.id";
  app.save(users);

  const s = app.settings();
  if (ourRateLimits(s.rateLimits)) {
    s.rateLimits.enabled = false;
    s.rateLimits.rules = PB_RULES;
  }
  if (s.backups.cron === BACKUP_CRON && s.backups.cronMaxKeep === BACKUP_KEEP) {
    s.backups.cron = "";
    s.backups.cronMaxKeep = 3;
  }
  app.save(s);
});
