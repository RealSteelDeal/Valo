package offsite

import (
	"bufio"
	"errors"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"

	"github.com/pocketbase/pocketbase"
	"github.com/spf13/cobra"
)

// RegisterCommands: `offsite list`, `offsite pull [name]` (jüngste bzw. genannte Sicherung aus dem S3-Speicher
// entschlüsselt nach pb_data/backups, danach im Dashboard zurückspielen) und `offsite decrypt <datei.age> <ziel.zip>`
// (ohne Server, Passphrase aus TL_BACKUP_PASSPHRASE oder von der Eingabe).
func RegisterCommands(app *pocketbase.PocketBase) {
	root := &cobra.Command{Use: "offsite", Short: "Verschlüsselte Sicherungen außerhalb des Servers"}
	withConfig := func() (*Config, error) {
		if !app.IsBootstrapped() {
			if err := app.Bootstrap(); err != nil {
				return nil, err
			}
		}
		c, err := Load(app)
		if err == nil && c == nil {
			err = errors.New("tl_offsite ist nicht eingerichtet")
		}
		return c, err
	}
	root.AddCommand(&cobra.Command{
		Use:   "list",
		Short: "Sicherungen im S3-Speicher, jüngste zuerst",
		RunE: func(cmd *cobra.Command, args []string) error {
			c, err := withConfig()
			if err != nil {
				return err
			}
			list, err := c.List()
			if err != nil {
				return err
			}
			for _, r := range list {
				fmt.Println(r.Key)
			}
			return nil
		},
	})
	root.AddCommand(&cobra.Command{
		Use:   "pull [name]",
		Short: "Sicherung holen und entschlüsselt nach pb_data/backups legen",
		Args:  cobra.MaximumNArgs(1),
		RunE: func(cmd *cobra.Command, args []string) error {
			c, err := withConfig()
			if err != nil {
				return err
			}
			key := ""
			if len(args) == 1 {
				key = args[0]
			} else {
				list, err := c.List()
				if err != nil {
					return err
				}
				if len(list) == 0 {
					return errors.New("keine Sicherung im S3-Speicher")
				}
				key = list[0].Key
			}
			name := strings.TrimSuffix(path.Base(key), Suffix)
			dir := localDir(app)
			if err := os.MkdirAll(dir, os.ModePerm); err != nil {
				return err
			}
			dst := filepath.Join(dir, name)
			if err := c.Fetch(key, dst); err != nil {
				os.Remove(dst)
				return err
			}
			work, err := WorkDir(app)
			if err != nil {
				return err
			}
			defer os.RemoveAll(work)
			users, err := CheckZip(dst, work)
			if err != nil {
				os.Remove(dst)
				return err
			}
			fmt.Printf("%s liegt in pb_data/backups (Konten: %d). Zurückspielen: Dashboard → Settings → Backups → Restore.\n", name, users)
			return nil
		},
	})
	root.AddCommand(&cobra.Command{
		Use:   "decrypt <datei.age> <ziel.zip>",
		Short: "Heruntergeladene Sicherung entschlüsseln (ohne Server)",
		Args:  cobra.ExactArgs(2),
		RunE: func(cmd *cobra.Command, args []string) error {
			pass := os.Getenv("TL_BACKUP_PASSPHRASE")
			if pass == "" {
				fmt.Fprint(os.Stderr, "Passphrase: ")
				line, err := bufio.NewReader(os.Stdin).ReadString('\n')
				if err != nil && line == "" {
					return err
				}
				pass = strings.TrimRight(line, "\r\n")
			}
			in, err := os.Open(args[0])
			if err != nil {
				return err
			}
			defer in.Close()
			if err := Decrypt(in, args[1], pass); err != nil {
				os.Remove(args[1])
				return err
			}
			work, err := os.MkdirTemp("", "tl_check_")
			if err != nil {
				return err
			}
			defer os.RemoveAll(work)
			users, err := CheckZip(args[1], work)
			if err != nil {
				return err
			}
			fmt.Printf("%s entschlüsselt und geprüft (Konten: %d).\n", args[1], users)
			return nil
		},
	})
	app.RootCmd.AddCommand(root)
}
