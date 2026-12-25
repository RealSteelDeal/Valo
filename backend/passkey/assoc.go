package passkey

import (
	"net/http"
	"os"
	"regexp"
	"strings"

	"github.com/pocketbase/pocketbase/core"
)

// Passkeys in der iPhone-App (iOS-Phase, 25. 12. 2026): iOS gibt einer App nur dann Passkeys einer Domain, wenn die
// Domain die App nennt (Associated Domains, `webcredentials`). Die Team-ID ist nicht geheim, steht aber erst mit dem
// Apple-Developer-Konto fest und kommt deshalb als Umgebungswert; ohne ihn gibt es die Datei nicht (404).
const (
	AssocPath   = "/.well-known/apple-app-site-association"
	teamEnv     = "TL_APPLE_TEAM_ID"
	appBundleID = "at.schuetters.trainingslog"
)

var teamIDPattern = regexp.MustCompile(`^[A-Z0-9]{10}$`)

// AppIDs: Kennungen der App für `webcredentials` (Team-ID.Bundle-ID); leer ohne gültige Team-ID.
func AppIDs(team string) []string {
	team = strings.TrimSpace(team)
	if !teamIDPattern.MatchString(team) {
		return nil
	}
	return []string{team + "." + appBundleID}
}

func handleAssoc(e *core.RequestEvent) error {
	apps := AppIDs(os.Getenv(teamEnv))
	if apps == nil {
		return e.NotFoundError("", nil)
	}
	e.Response.Header().Set("Cache-Control", "no-cache")
	return e.JSON(http.StatusOK, map[string]any{"webcredentials": map[string]any{"apps": apps}})
}
