/// <reference path="../pb_data/types.d.ts" />

// Korrektur A38: Push-Abos speicherten den User-Agent des Browsers ohne Zweck und ohne Nennung auf der
// Datenschutzseite. Der Server speichert ihn seit diesem Stand nicht mehr (`backend/push/routes.go`); diese Migration
// leert die schon gespeicherten Werte. Das Feld `ua` bleibt im Schema (ältere Clients schicken es weiter mit).
// `down` kann die Werte nicht zurückholen und ändert nichts.

migrate((app) => {
  app.db().newQuery("UPDATE push_subscriptions SET ua = ''").execute();
}, () => {});
