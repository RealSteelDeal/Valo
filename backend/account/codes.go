package account

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
)

// Einladungs- und Reset-Codes (docs/konzepte/freunde.md 3.1, 3.5, 5.2, D4): 8 Zeichen aus 30 (ohne 0/O, 1/I/L, U;
// etwa 39 bit, G), angezeigt als XXXX-XXXX. Gespeichert wird nur HMAC-SHA-256(Pepper, Code): Bei 39 bit rechnet sonst
// jeder mit einer Kopie der Datenbank oder einer PocketBase-Sicherung alle Kandidaten nach. Das Pepper kommt aus
// TL_CODE_PEPPER bzw. liegt in pb_data/tl_private/code_pepper (außerhalb der Sicherungen, 0600; erzeugt beim ersten
// Bedarf). Geht es verloren, gelten offene Codes nicht mehr („Code nicht gefunden“, ein neuer ist nötig).

const (
	codeAlphabet  = "23456789ABCDEFGHJKMNPQRSTVWXYZ"
	codeLen       = 8
	EnvCodePepper = "TL_CODE_PEPPER"
	pepperName    = "code_pepper"
)

// newCode: zufälliger Code ohne Verzerrung (Bytes ab 240 = 8 × 30 werden verworfen).
func newCode() (string, error) {
	out := make([]byte, 0, codeLen)
	buf := make([]byte, 16)
	for len(out) < codeLen {
		if _, err := rand.Read(buf); err != nil {
			return "", err
		}
		for _, b := range buf {
			if b < 240 && len(out) < codeLen {
				out = append(out, codeAlphabet[int(b)%len(codeAlphabet)])
			}
		}
	}
	return string(out), nil
}

// normalizeCode: Großbuchstaben, ohne Leerzeichen und Bindestriche; ok = 8 Zeichen aus dem Alphabet.
func normalizeCode(in string) (string, bool) {
	var b strings.Builder
	for _, r := range strings.ToUpper(in) {
		switch r {
		case ' ', '\t', '\n', '\r', '-', '‐', '‑', '–', '—', ' ':
			continue
		}
		b.WriteRune(r)
	}
	c := b.String()
	if len(c) != codeLen {
		return c, false
	}
	for _, r := range c {
		if !strings.ContainsRune(codeAlphabet, r) {
			return c, false
		}
	}
	return c, true
}

// formatCode: XXXX-XXXX für Anzeige und Teilen.
func formatCode(c string) string {
	if len(c) != codeLen {
		return c
	}
	return c[:4] + "-" + c[4:]
}

var errPepperFile = errors.New("code_pepper unlesbar")

// codePepper: einmal je Prozess geladen bzw. erzeugt. Eine vorhandene, aber kaputte Datei wird nie überschrieben
// (sonst gälten offene Codes still nicht mehr); dann scheitern die Code-Routen mit 500, bis sie repariert ist.
func (s *Service) codePepper() ([]byte, error) {
	s.pepperMu.Lock()
	defer s.pepperMu.Unlock()
	if s.pepper != nil {
		return s.pepper, nil
	}
	if v := strings.TrimSpace(s.Getenv(EnvCodePepper)); v != "" {
		s.pepper = []byte(v)
		return s.pepper, nil
	}
	dir, err := PrivateDir(s.app)
	if err != nil {
		return nil, err
	}
	p, err := loadOrCreatePepper(filepath.Join(dir, pepperName))
	if err != nil {
		return nil, err
	}
	s.pepper = p
	return p, nil
}

func loadOrCreatePepper(path string) ([]byte, error) {
	raw, err := os.ReadFile(path)
	if errors.Is(err, fs.ErrNotExist) {
		key := make([]byte, 32)
		if _, err := rand.Read(key); err != nil {
			return nil, err
		}
		// Erst vollständig in eine temporäre Datei, dann per Link an ihren Platz: nie eine halb geschriebene Datei, und
		// ein gleichzeitiger zweiter Start überschreibt kein schon gültiges Pepper.
		tmp, err := os.CreateTemp(filepath.Dir(path), pepperName+".tmp*")
		if err != nil {
			return nil, err
		}
		defer os.Remove(tmp.Name())
		if err := tmp.Chmod(0o600); err != nil {
			tmp.Close()
			return nil, err
		}
		if _, err := tmp.WriteString(hex.EncodeToString(key) + "\n"); err != nil {
			tmp.Close()
			return nil, err
		}
		if err := tmp.Close(); err != nil {
			return nil, err
		}
		if err := os.Link(tmp.Name(), path); errors.Is(err, fs.ErrExist) {
			return loadOrCreatePepper(path)
		} else if err != nil {
			return nil, err
		}
		return key, nil
	}
	if err != nil {
		return nil, err
	}
	key, err := hex.DecodeString(strings.TrimSpace(string(raw)))
	if err != nil || len(key) != 32 {
		return nil, fmt.Errorf("%w: %s", errPepperFile, path)
	}
	return key, nil
}

// codeHash: HMAC-SHA-256 des normalisierten Codes, hex (64 Zeichen wie invites.code_hash).
func codeHash(pepper []byte, code string) string {
	m := hmac.New(sha256.New, pepper)
	m.Write([]byte(code))
	return hex.EncodeToString(m.Sum(nil))
}
