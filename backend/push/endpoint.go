package push

import (
	"errors"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strings"
	"syscall"
	"time"
)

// Push-Dienste der Browser (Prüfung Server 23. 12. 2026, M1). Ein Abo nennt die Adresse, an die der Server später
// sendet; ohne diese Liste könnte ein angemeldetes Konto den Server beliebige Rechner aufrufen lassen, auch im
// Docker-Netz. Ein Eintrag mit Punkt am Anfang gilt für alle Unterdomänen. Meldet ein Browser einen anderen Dienst,
// lehnt /api/push/subscribe ab und schreibt den Rechnernamen ins Log; dann hier ergänzen.
var pushHosts = []string{
	"fcm.googleapis.com",         // Chrome, Edge und andere Chromium-Browser
	"jmt17.google.com",           // Chrome (neuere Abos)
	"android.googleapis.com",     // Chrome, alte Abos
	".push.services.mozilla.com", // Firefox
	".push.apple.com",            // Safari, Web-App am iPhone
	".notify.windows.com",        // Edge unter Windows
}

const maxEndpointLen = 1000

// knownPushHost: https, Standard-Port, keine Zugangsdaten in der Adresse und ein Rechner aus pushHosts.
func knownPushHost(endpoint string) bool {
	if len(endpoint) > maxEndpointLen {
		return false
	}
	u, err := url.Parse(endpoint)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Port() != "" && u.Port() != "443" {
		return false
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	for _, h := range pushHosts {
		if host == h || strings.HasPrefix(h, ".") && strings.HasSuffix(host, h) {
			return true
		}
	}
	return false
}

// endpointHost für Logs: nie die ganze Adresse (ihr Pfad ist das Geheimnis des Abos).
func endpointHost(endpoint string) string {
	u, err := url.Parse(endpoint)
	if err != nil {
		return ""
	}
	return u.Hostname()
}

var errPrivateAddr = errors.New("push: Adresse nicht öffentlich")

// publicAddr weist alles ab, was nicht ins öffentliche Netz zeigt (auch wenn ein erlaubter Name dorthin auflöst).
func publicAddr(address string) error {
	ap, err := netip.ParseAddrPort(address)
	if err != nil {
		return errPrivateAddr
	}
	a := ap.Addr().Unmap()
	if !a.IsGlobalUnicast() || a.IsPrivate() || a.IsLoopback() || a.IsLinkLocalUnicast() {
		return errPrivateAddr
	}
	return nil
}

// pushClient folgt keinen Weiterleitungen und verbindet nur zu öffentlichen Adressen; geprüft wird die aufgelöste
// Adresse beim Verbinden, nicht der Name.
var pushClient = &http.Client{
	Timeout:       15 * time.Second,
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
	Transport: &http.Transport{
		Proxy: nil,
		DialContext: (&net.Dialer{
			Timeout: 10 * time.Second,
			Control: func(_, address string, _ syscall.RawConn) error { return publicAddr(address) },
		}).DialContext,
		TLSHandshakeTimeout:   10 * time.Second,
		ResponseHeaderTimeout: 10 * time.Second,
		MaxIdleConns:          10,
		IdleConnTimeout:       90 * time.Second,
		ForceAttemptHTTP2:     true,
	},
}
