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

// maxEndpointLen wie das Feld push_subscriptions.endpoint (Migration 1796054400_push.js).
const maxEndpointLen = 2000

// knownPushHost: https, keine Zugangsdaten in der Adresse und ein Rechner aus pushHosts, in genau einer Schreibweise
// (klein, ohne Port und Schlusspunkt), damit dasselbe Abo nicht mehrfach gespeichert und beliefert wird.
func knownPushHost(endpoint string) bool {
	if len(endpoint) > maxEndpointLen {
		return false
	}
	u, err := url.Parse(endpoint)
	if err != nil || u.Scheme != "https" || u.User != nil {
		return false
	}
	host := u.Host
	if host != strings.ToLower(host) || !strings.HasPrefix(endpoint, "https://"+host+"/") {
		return false
	}
	for _, h := range pushHosts {
		if sub := strings.HasPrefix(h, "."); !sub && host == h || sub && len(host) > len(h) && strings.HasSuffix(host, h) {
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
	for _, p := range reservedNets {
		if p.Contains(a) {
			return errPrivateAddr
		}
	}
	return nil
}

// reservedNets: Bereiche, die netip nicht als privat führt, aber nicht ins öffentliche Netz zeigen (Carrier-NAT,
// Test- und reservierte Netze, NAT64, 6to4, alte standortlokale Adressen).
var reservedNets = func() []netip.Prefix {
	var out []netip.Prefix
	for _, s := range []string{"0.0.0.0/8", "100.64.0.0/10", "192.0.0.0/24", "192.0.2.0/24", "198.18.0.0/15", "198.51.100.0/24", "203.0.113.0/24", "240.0.0.0/4", "64:ff9b::/96", "64:ff9b:1::/48", "2002::/16", "2001:db8::/32", "fec0::/10"} {
		out = append(out, netip.MustParsePrefix(s))
	}
	return out
}()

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
