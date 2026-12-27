// Package push versendet Web-Push-Benachrichtigungen (VAPID) für Valo:
// Pausen- und Timer-Ende, Trainingserinnerungen, Upload-Hinweis, Wochenrückblick.
package push

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	webpush "github.com/SherClockHolmes/webpush-go"
	"github.com/pocketbase/dbx"
	"github.com/pocketbase/pocketbase/core"

	"valo/limit"
)

// Message ist der Inhalt einer Benachrichtigung; URL ist ein Pfad der App.
type Message struct {
	Title string
	Body  string
	URL   string
	Tag   string
}

// Target ist ein Abo eines Geräts.
type Target struct {
	Endpoint string
	P256dh   string
	Auth     string
	Origin   string
}

// Sender stellt eine Nachricht zu und liefert den HTTP-Status des Push-Dienstes.
type Sender func(ctx context.Context, t Target, payload []byte, keys Keys) (int, error)

type Keys struct {
	Public  string
	Private string
}

type Service struct {
	app  core.App
	Send Sender
	Now  func() time.Time
	// KnownHost prüft die Adresse eines Abos gegen die Liste der Push-Dienste (Tests setzen eine eigene Prüfung).
	KnownHost func(endpoint string) bool
	// ConsentOK: darf das Konto Daten am Server ablegen (Bestandskonto bzw. Einwilligung A)? main.go setzt
	// account.ConsentOK; nil = keine Prüfung (Tests dieses Pakets). Das Paket liest die Einwilligungen nie selbst.
	ConsentOK func(app core.App, user *core.Record) (bool, error)
	// APNs: Versand an die iPhone-App; nil, solange der Schlüssel von Apple fehlt (apns.go).
	APNs *APNs

	mu   sync.Mutex
	keys *Keys

	// runMu: nur ein Lauf über fällige Jobs zugleich (Worker und der Sofortlauf nach /api/push/schedule), sonst
	// verschicken zwei Läufe denselben Job doppelt.
	runMu sync.Mutex

	testLimit  *limit.Limiter
	schedLimit *limit.Limiter
	subLimit   *limit.Limiter
}

// Grenzen je Konto (G, Prüfung Server 23. 12. 2026, M3): Abos, Fehler in Folge bis zum Löschen eines abgelehnten Abos,
// offene Jobs sowie Anfragen je Minute. Die Einheit plant je Pause einen Job und ersetzt ihn bei „±15 s“; 120 je
// Minute liegt weit über jedem Tippen.
const (
	maxSubscriptions = 10
	maxFailures      = 10
	maxOpenJobs      = 200
)

func New(app core.App) *Service {
	return &Service{
		app: app, Send: webpushSender, Now: time.Now, KnownHost: knownPushHost,
		testLimit:  limit.New(5, time.Minute),
		schedLimit: limit.New(120, time.Minute),
		subLimit:   limit.New(20, time.Minute),
	}
}

// Register hängt Routen, Worker und Zeitplan an die App.
func Register(app core.App) *Service {
	s := New(app)
	// Ein kaputter Schlüssel hält den Server nicht auf: Die iPhone-App plant dann weiter selbst.
	apns, err := APNsFromEnv()
	if err != nil {
		app.Logger().Error("push: APNs nicht eingerichtet", "error", err)
	}
	s.APNs = apns
	app.OnServe().BindFunc(func(e *core.ServeEvent) error {
		s.routes(e)
		ctx, cancel := context.WithCancel(context.Background())
		go s.worker(ctx, 2*time.Second)
		app.OnTerminate().BindFunc(func(te *core.TerminateEvent) error {
			cancel()
			return te.Next()
		})
		return e.Next()
	})
	app.Cron().MustAdd("push_schedule", "* * * * *", func() {
		if err := s.RunScheduledSince(s.Now()); err != nil {
			app.Logger().Error("push: Zeitplan", "error", err)
		}
	})
	app.Cron().MustAdd("push_jobs_cleanup", "27 3 * * *", func() {
		n, err := s.Cleanup(s.Now())
		if err != nil {
			app.Logger().Error("push: Aufräumen", "error", err)
		} else if n > 0 {
			app.Logger().Info("push: erledigte Jobs gelöscht", "count", n)
		}
	})
	return s
}

// VAPIDKeys liefert das Schlüsselpaar: aus der Umgebung oder aus push_keys,
// beim ersten Bedarf automatisch erzeugt und gespeichert.
func (s *Service) VAPIDKeys() (Keys, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.keys != nil {
		return *s.keys, nil
	}
	if pub, priv := os.Getenv("VAPID_PUBLIC_KEY"), os.Getenv("VAPID_PRIVATE_KEY"); pub != "" && priv != "" {
		s.keys = &Keys{Public: pub, Private: priv}
		return *s.keys, nil
	}
	found, err := s.app.FindFirstRecordByFilter("push_keys", "")
	if err == nil {
		s.keys = &Keys{Public: found.GetString("public"), Private: found.GetString("private")}
		return *s.keys, nil
	}
	// Nur wenn es wirklich noch keinen Schlüssel gibt: Ein zweites Paar nach einem Lesefehler machte alle Abos ungültig.
	if !errors.Is(err, sql.ErrNoRows) {
		return Keys{}, err
	}
	priv, pub, err := webpush.GenerateVAPIDKeys()
	if err != nil {
		return Keys{}, err
	}
	col, err := s.app.FindCollectionByNameOrId("push_keys")
	if err != nil {
		return Keys{}, err
	}
	rec := core.NewRecord(col)
	rec.Set("public", pub)
	rec.Set("private", priv)
	if err := s.app.Save(rec); err != nil {
		return Keys{}, err
	}
	s.keys = &Keys{Public: pub, Private: priv}
	return *s.keys, nil
}

// Payload im Format von Declarative Web Push (iOS ab 18.4). Ältere Browser
// erhalten dieselben Daten und zeigen sie über den Service Worker an.
func Payload(m Message, origin string) []byte {
	n := map[string]any{
		"title":    m.Title,
		"body":     m.Body,
		"navigate": strings.TrimRight(origin, "/") + "/" + strings.TrimLeft(m.URL, "/"),
		"lang":     "de-AT",
	}
	if m.Tag != "" {
		n["tag"] = m.Tag
	}
	b, _ := json.Marshal(map[string]any{"web_push": 8030, "notification": n})
	return b
}

func webpushSender(ctx context.Context, t Target, payload []byte, keys Keys) (int, error) {
	resp, err := webpush.SendNotificationWithContext(ctx, payload, &webpush.Subscription{
		Endpoint: t.Endpoint,
		Keys:     webpush.Keys{P256dh: t.P256dh, Auth: t.Auth},
	}, &webpush.Options{
		HTTPClient:      pushClient,
		Subscriber:      t.Origin,
		VAPIDPublicKey:  keys.Public,
		VAPIDPrivateKey: keys.Private,
		TTL:             pushTTL,
		Urgency:         webpush.UrgencyHigh,
	})
	if err != nil {
		return 0, err
	}
	defer resp.Body.Close()
	return resp.StatusCode, nil
}

// pushTTL: So viele Sekunden hält der Push-Dienst eine Mitteilung für ein Gerät ohne Netz bereit.
const pushTTL = 600

// ErrNoDevice: Das Konto hat kein Abo.
var ErrNoDevice = errors.New("kein Gerät angemeldet")

// errUnreachable steht für jeden Verbindungsfehler: Der Text des Fehlers enthielte die Adresse des Abos (ihr Pfad ist
// sein Geheimnis) und Namen aus dem internen Netz; er geht nur gekürzt ins Log, nie in die Antwort oder in push_jobs.
var errUnreachable = errors.New("Push-Dienst nicht erreichbar")

// errNoAPNs: Das Konto hat ein Abo der iPhone-App, dem Server fehlt aber (wieder) der Schlüssel von Apple.
// apnsStale: so lange gilt ein Abo der iPhone-App ohne neue Anmeldung des Geräts.
const apnsStale = 60 * 24 * time.Hour

var errNoAPNs = errors.New("Apple-Push nicht eingerichtet")

// errInternal: Fehler am eigenen Server (Datenbank, Schlüssel); Einzelheiten stehen nur im Log.
var errInternal = errors.New("Serverfehler")

// cause nimmt dem Fehler des HTTP-Clients die Adresse.
func cause(err error) error {
	var ue *url.Error
	if errors.As(err, &ue) {
		return ue.Err
	}
	return err
}

// SendToUser stellt eine Nachricht an alle Geräte eines Nutzers zu; die iPhone-App (APNs) bekommt nur, was sie nicht
// selbst am Gerät erzeugt (deviceOnly).
// Abgelaufene Abos (404/410) werden gelöscht, ebenso nach maxFailures Versuchen Abos, deren Dienst nicht in der Liste
// steht. Liefert die Zahl erfolgreicher Zustellungen.
func (s *Service) SendToUser(ctx context.Context, userID string, m Message) (int, error) {
	n, _, err := s.deliver(ctx, userID, m)
	return n, err
}

// delivery: was der Push-Dienst zu einem Abo geantwortet hat (Testmitteilung).
type delivery struct {
	endpoint string
	updated  time.Time
	status   int
	id       string
	err      error
}

func (d delivery) ok() bool { return d.err == nil && d.status >= 200 && d.status < 300 }

// String für das Log: nur Dienst, Status und Grund bzw. Apples Kennung, nie die Adresse des Abos.
func (d delivery) String() string {
	out := endpointHost(d.endpoint) + " " + strconv.Itoa(d.status)
	switch {
	case d.id != "":
		out += " " + d.id
	case d.err != nil:
		out += " " + clip(cause(d.err).Error(), 120)
	}
	return out
}

func (s *Service) deliver(ctx context.Context, userID string, m Message) (int, []delivery, error) {
	keys, err := s.VAPIDKeys()
	if err != nil {
		s.app.Logger().Error("push: Schlüssel nicht verfügbar", "error", err)
		return 0, nil, errInternal
	}
	subs, err := s.app.FindAllRecords("push_subscriptions", dbx.HashExp{"user": userID})
	if err != nil {
		s.app.Logger().Error("push: Abos nicht lesbar", "error", err)
		return 0, nil, errInternal
	}
	if len(subs) == 0 {
		return 0, nil, ErrNoDevice
	}
	ok := 0
	var done []delivery
	var lastErr error
	for _, sub := range subs {
		t := Target{Endpoint: sub.GetString("endpoint"), P256dh: sub.GetString("p256dh"), Auth: sub.GetString("auth"), Origin: sub.GetString("origin")}
		apns := isAPNs(t.Endpoint)
		if apns && deviceOnly[m.Tag] {
			continue
		}
		if apns && s.APNs == nil {
			lastErr = errNoAPNs
			done = append(done, delivery{endpoint: t.Endpoint, updated: sub.GetDateTime("updated").Time(), err: errNoAPNs})
			continue
		}
		// Die App meldet ihr Gerät bei jeder Nutzung neu an. Ein Abo, das lange niemand erneuert hat, gehört zu einer
		// gelöschten App oder einem abgemeldeten Gerät, das den Server nicht mehr erreicht hat: Apple meldet das nicht
		// verlässlich, also endet es hier (G).
		if apns && s.Now().Sub(sub.GetDateTime("updated").Time()) > apnsStale {
			_ = s.app.Delete(sub)
			continue
		}
		known := apns || s.KnownHost(t.Endpoint)
		var status int
		var id string
		var err error
		if known {
			sctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			if apns {
				status, id, err = s.APNs.Send(sctx, t, m)
			} else {
				status, err = s.Send(sctx, t, Payload(m, t.Origin), keys)
			}
			cancel()
		} else {
			err = errors.New("Push-Dienst unbekannt")
		}
		done = append(done, delivery{t.Endpoint, sub.GetDateTime("updated").Time(), status, id, err})
		switch {
		case status == http.StatusNotFound || status == http.StatusGone:
			_ = s.app.Delete(sub)
		case err == nil && status >= 200 && status < 300:
			ok++
			if sub.GetInt("failures") != 0 {
				sub.Set("failures", 0)
				_ = s.app.Save(sub)
			}
		default:
			switch {
			case !known:
			case errors.As(err, new(*APNsError)):
				// z. B. InvalidProviderToken (Key-ID, Team-ID) oder BadTopic: ohne diese Zeile sähe man den Grund nirgends
				s.app.Logger().Warn("push: Apple lehnt ab", "error", err.Error())
				err = errors.New("Push-Dienst antwortet " + http.StatusText(status))
			case err != nil:
				s.app.Logger().Warn("push: Zustellung gescheitert", "host", endpointHost(t.Endpoint), "error", cause(err).Error())
				err = errUnreachable
			default:
				err = errors.New("Push-Dienst antwortet " + http.StatusText(status))
			}
			lastErr = err
			n := sub.GetInt("failures") + 1
			// Gelöscht wird nur ein Abo, das der Server nie aufrufen wird. Alle anderen Fehler zählen bloß: 401/403
			// kommen auch von der eigenen Seite (geänderter VAPID-Schlüssel, falsche Uhr) und träfen dann alle Konten,
			// und der Client meldet ein gelöschtes Abo erst wieder an, wenn der Browser es erneuert.
			if !known && n >= maxFailures {
				_ = s.app.Delete(sub)
				break
			}
			sub.Set("failures", n)
			_ = s.app.Save(sub)
		}
	}
	if ok == 0 && lastErr != nil {
		return 0, done, lastErr
	}
	return ok, done, nil
}
