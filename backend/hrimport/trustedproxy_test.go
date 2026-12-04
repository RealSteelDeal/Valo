package hrimport

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/pocketbase/pocketbase/core"
)

// trustedProxyMigration: die JS-Migration *_trusted_proxy.js, wie jsvm sie registriert hat. Sie muss die
// einzige Migration sein, die `trustedProxy` erwähnt (gleich unter welchem Dateinamen), sonst leert ein
// `down` der anderen den gleich aussehenden Wert.
func trustedProxyMigration(t *testing.T) *core.Migration {
	t.Helper()
	const dir = "../pb_migrations"
	entries, err := os.ReadDir(dir)
	if err != nil {
		t.Fatal(err)
	}
	var mentions []string
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".js") {
			continue
		}
		src, err := os.ReadFile(filepath.Join(dir, e.Name()))
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(src), "trustedProxy") {
			mentions = append(mentions, e.Name())
		}
	}
	if len(mentions) != 1 || !strings.HasSuffix(mentions[0], "_trusted_proxy.js") {
		t.Fatalf("trustedProxy muss in genau einer Migration *_trusted_proxy.js stehen, gefunden in %v", mentions)
	}

	var found *core.Migration
	for _, m := range core.AppMigrations.Items() {
		if strings.HasSuffix(m.File, "_trusted_proxy.js") {
			if found != nil {
				t.Fatalf("trustedProxy in mehreren Migrationen: %s und %s", found.File, m.File)
			}
			found = m
		}
	}
	if found == nil {
		t.Fatal("Migration *_trusted_proxy.js fehlt")
	}
	return found
}

func setTrustedProxy(t *testing.T, headers []string, leftmost bool) {
	t.Helper()
	s, err := testApp.Settings().Clone()
	if err != nil {
		t.Fatal(err)
	}
	s.TrustedProxy.Headers = headers
	s.TrustedProxy.UseLeftmostIP = leftmost
	if err := testApp.Save(s); err != nil {
		t.Fatal(err)
	}
}

func wantTrustedProxy(t *testing.T, step string, headers []string, leftmost bool) {
	t.Helper()
	tp := testApp.Settings().TrustedProxy
	if !slices.Equal(tp.Headers, headers) || tp.UseLeftmostIP != leftmost {
		t.Fatalf("%s: trustedProxy = %v/%v, erwartet %v/%v", step, tp.Headers, tp.UseLeftmostIP, headers, leftmost)
	}
}

// Die Migration setzt X-Forwarded-For mit dem rechten Eintrag, überschreibt keinen gesetzten Wert und nimmt
// beim Zurückrollen nur ihren eigenen Wert zurück.
func TestTrustedProxyMigration(t *testing.T) {
	ours := []string{"X-Forwarded-For"}
	wantTrustedProxy(t, "nach allen Migrationen", ours, false)

	m := trustedProxyMigration(t)
	before := testApp.Settings().TrustedProxy
	t.Cleanup(func() { setTrustedProxy(t, before.Headers, before.UseLeftmostIP) })

	if err := m.Down(testApp); err != nil {
		t.Fatal(err)
	}
	wantTrustedProxy(t, "down mit eigenem Wert", nil, false)
	if err := m.Down(testApp); err != nil {
		t.Fatal(err)
	}
	wantTrustedProxy(t, "down zweimal", nil, false)
	if err := m.Up(testApp); err != nil {
		t.Fatal(err)
	}
	wantTrustedProxy(t, "up auf leerer Einstellung", ours, false)

	// Im Dashboard gesetzte Werte bleiben in beide Richtungen.
	for _, c := range []struct {
		headers  []string
		leftmost bool
	}{
		{[]string{"X-Real-IP"}, false},
		{[]string{"CF-Connecting-IP", "X-Forwarded-For"}, false},
		{ours, true},
	} {
		setTrustedProxy(t, c.headers, c.leftmost)
		if err := m.Up(testApp); err != nil {
			t.Fatal(err)
		}
		wantTrustedProxy(t, "up mit Dashboard-Wert", c.headers, c.leftmost)
		if err := m.Down(testApp); err != nil {
			t.Fatal(err)
		}
		wantTrustedProxy(t, "down mit Dashboard-Wert", c.headers, c.leftmost)
	}

	// Leere Liste mit useLeftmostIP aus einem alten Dashboard-Stand: up setzt den rechten Eintrag.
	setTrustedProxy(t, []string{}, true)
	if err := m.Up(testApp); err != nil {
		t.Fatal(err)
	}
	wantTrustedProxy(t, "up nach leerer Liste mit leftmost", ours, false)
}
