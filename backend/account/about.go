package account

import (
	"encoding/json"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"github.com/pocketbase/pocketbase/core"

	"valo/admin"
)

// Umgebungswerte des Containers (docker-compose.yml, Werte nur in der .env auf dem VPS, nie im Repo).
const (
	EnvOperatorName    = "TL_OPERATOR_NAME"
	EnvOperatorContact = "TL_OPERATOR_CONTACT"
	EnvOperatorPlace   = "TL_OPERATOR_PLACE"
	EnvServerLocation  = "TL_SERVER_LOCATION"
	EnvHostBackupDays  = "TL_HOST_BACKUP_DAYS"
	maxEnvText         = 200 // (G)
	maxBackupDays      = 3650
)

type operatorInfo struct {
	Name    string `json:"name"`
	Contact string `json:"contact"`
	Place   string `json:"place"`
}

type backupInfo struct {
	Cron     string `json:"cron"` // leer = keine automatischen Sicherungen
	Keep     int    `json:"keep"`
	Last     string `json:"last"`     // Stand der jüngsten Sicherung (RFC 3339, UTC), leer = keine bekannt
	Verified string `json:"verified"` // Stand der jüngsten Sicherung, die sich zurücklesen ließ; gleich `last` = in Ordnung
	// verschlüsselte Ablage außerhalb des VPS (offsite): Rechnername des Ziels (leer = keine), jüngste und zuletzt
	// zurückgeholte, entschlüsselte und geprüfte Sicherung dort
	Offsite         string `json:"offsite"`
	OffsiteLast     string `json:"offsite_last"`
	OffsiteVerified string `json:"offsite_verified"`
}

// About: öffentliche Angaben für Datenschutzseite und „Hilfe und Info“ (3.7) und die Prüfung nach dem Deploy (9).
type About struct {
	Operator       operatorInfo `json:"operator"`
	OperatorOK     bool         `json:"operator_ok"` // Name, Kontakt und Ort gesetzt; sonst bleibt „Freund einladen“ gesperrt
	ServerLocation string       `json:"server_location"`
	Policy         int          `json:"policy"`
	Backups        backupInfo   `json:"backups"`
	HostBackupDays *int         `json:"host_backup_days"` // Aufbewahrung der VM-Sicherungen beim Hoster; null = unbekannt
	IPHeader       bool         `json:"ip_header"`        // echte Client-IP aus dem Proxy-Header (Rate-Limits je IP)
	AdminMFA       bool         `json:"admin_mfa"`        // Dashboard nur mit E-Mail-Code (backend/admin, Prüfung A2)
	Version        string       `json:"version"`
}

func (s *Service) env(name string) string {
	v := strings.TrimSpace(s.Getenv(name))
	if r := []rune(v); len(r) > maxEnvText {
		v = string(r[:maxEnvText])
	}
	return v
}

func (s *Service) About() About {
	op := operatorInfo{Name: s.env(EnvOperatorName), Contact: s.env(EnvOperatorContact), Place: s.env(EnvOperatorPlace)}
	st := s.app.Settings()
	last, verified := s.backupTimes()
	b := backupInfo{Cron: st.Backups.Cron, Last: last, Verified: verified}
	if s.offsite != nil {
		o := s.offsite.Status()
		b.Offsite, b.OffsiteLast, b.OffsiteVerified = o.Host, rfc(o.Last), rfc(o.Verified)
	}
	if b.Cron != "" {
		b.Keep = st.Backups.CronMaxKeep
	}
	var days *int
	if n, err := strconv.Atoi(s.env(EnvHostBackupDays)); err == nil && n >= 0 && n <= maxBackupDays {
		days = &n
	}
	return About{
		Operator:       op,
		OperatorOK:     op.Name != "" && op.Contact != "" && op.Place != "",
		ServerLocation: s.env(EnvServerLocation),
		Policy:         PolicyVersion,
		Backups:        b,
		HostBackupDays: days,
		IPHeader:       len(st.TrustedProxy.Headers) > 0,
		AdminMFA:       admin.MFA(s.app),
		Version:        s.buildVersion(),
	}
}

// buildVersion: Commit aus version.json des gebauten Frontends (Dockerfile), sonst leer.
func (s *Service) buildVersion() string {
	s.versionOnce.Do(func() {
		if s.publicDir == "" {
			return
		}
		raw, err := os.ReadFile(filepath.Join(s.publicDir, "version.json"))
		if err != nil {
			return
		}
		var v struct {
			Sha string `json:"sha"`
		}
		if json.Unmarshal(raw, &v) == nil && len(v.Sha) <= 64 {
			s.version = v.Sha
		}
	})
	return s.version
}

func (s *Service) handleAbout(e *core.RequestEvent) error {
	e.Response.Header().Set("Cache-Control", "no-cache")
	return e.JSON(http.StatusOK, s.About())
}
