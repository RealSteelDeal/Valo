// Package limit zählt Anfragen im Speicher (gleitendes Fenster), für die eigenen Rate-Limits der Go-Routen
// (hrimport, account). Ein Neustart setzt die Zähler zurück (G).
package limit

import (
	"net/netip"
	"sync"
	"time"
)

// IPKey fasst IPv6-Adressen auf ihr /64-Präfix zusammen, sonst könnte ein Anschluss mit einem ganzen Präfix
// je Anfrage eine neue Adresse nehmen (G: üblich, für den einzelnen Anbieter nicht belegt). IPv4 (auch als
// IPv4-in-IPv6) bleibt je Adresse; nicht lesbare Werte bleiben unverändert.
func IPKey(ip string) string {
	addr, err := netip.ParseAddr(ip)
	if err != nil {
		return ip
	}
	addr = addr.Unmap()
	if addr.Is4() {
		return addr.String()
	}
	p, err := addr.WithZone("").Prefix(64)
	if err != nil {
		return ip
	}
	return p.String()
}

// Limiter erlaubt je Schlüssel höchstens `max` Treffer im Fenster `win`.
type Limiter struct {
	mu   sync.Mutex
	max  int
	win  time.Duration
	hits map[string][]time.Time
	// swept: letzter Durchgang, der abgelaufene Schlüssel entfernt hat
	swept time.Time
}

func New(max int, win time.Duration) *Limiter {
	return &Limiter{max: max, win: win, hits: map[string][]time.Time{}}
}

// Allow zählt einen Treffer, wenn das Limit noch nicht erreicht ist; sonst false (ohne zu zählen).
func (l *Limiter) Allow(k string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	// Speicher begrenzen: abgelaufene Schlüssel einmal je Fenster entfernen (vorher erst ab 10 000 Schlüsseln, N12)
	if now.Sub(l.swept) >= l.win || len(l.hits) > 10000 {
		l.swept = now
		for key, list := range l.hits {
			if len(list) == 0 || now.Sub(list[len(list)-1]) >= l.win {
				delete(l.hits, key)
			}
		}
	}
	list := l.hits[k]
	i := 0
	for i < len(list) && now.Sub(list[i]) >= l.win {
		i++
	}
	list = list[i:]
	if len(list) >= l.max {
		l.hits[k] = list
		return false
	}
	l.hits[k] = append(list, now)
	return true
}

// Blocked: Das Limit ist im Fenster schon erreicht (ohne zu zählen).
func (l *Limiter) Blocked(k string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	n := 0
	for _, t := range l.hits[k] {
		if now.Sub(t) < l.win {
			n++
		}
	}
	return n >= l.max
}

// Undo gibt einen mit Allow(k, at) belegten Platz zurück (für Limits, die nur abgewiesene Anfragen zählen, aber den
// Platz vor der Prüfung belegen müssen, damit gleichzeitige Anfragen nicht alle an einer leeren Sperre vorbeikommen).
func (l *Limiter) Undo(k string, at time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	list := l.hits[k]
	for i := len(list) - 1; i >= 0; i-- {
		if list[i].Equal(at) {
			l.hits[k] = append(list[:i:i], list[i+1:]...)
			return
		}
	}
}

// Reset vergisst alle Treffer eines Schlüssels (z. B. Fehlversuche je Konto, sobald ein neuer Code gilt).
func (l *Limiter) Reset(k string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.hits, k)
}
