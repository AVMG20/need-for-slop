// Package config reads the server settings from the environment (and .env when present).
package config

import (
	"bufio"
	"os"
	"strings"
)

type Config struct {
	Env           string // APP_ENV; "production" disables dev conveniences
	Port          string
	DataDir       string
	HubURL        string
	AppID         string
	AppKey        string
	DevLogin      bool
	SessionSecret string
	PublicURL     string
}

func (c Config) Production() bool { return c.Env == "production" }

// Load reads .env (without overriding variables already set) and then the environment.
func Load() Config {
	loadDotEnv(".env")
	c := Config{
		Env:           os.Getenv("APP_ENV"),
		Port:          get("PORT", "8080"),
		DataDir:       get("DATA_DIR", "./data"),
		HubURL:        strings.TrimRight(get("PNX_HUB_URL", "https://polymarket.avmg.nl"), "/"),
		AppID:         get("PNX_APP_ID", "nitrorush"),
		AppKey:        os.Getenv("PNX_APP_KEY"),
		SessionSecret: os.Getenv("SESSION_SECRET"),
		PublicURL:     strings.TrimRight(os.Getenv("PUBLIC_URL"), "/"),
	}
	devLogin := "true"
	if c.Production() {
		devLogin = "false"
	}
	c.DevLogin = get("DEV_LOGIN", devLogin) == "true"
	if c.PublicURL == "" && c.Production() {
		c.PublicURL = "https://needforslop.avmg.nl"
	}
	return c
}

func get(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func loadDotEnv(path string) {
	f, err := os.Open(path)
	if err != nil {
		return
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		key, val, ok := strings.Cut(strings.TrimPrefix(line, "export "), "=")
		if !ok {
			continue
		}
		key, val = strings.TrimSpace(key), strings.TrimSpace(val)
		if len(val) >= 2 && (val[0] == '"' || val[0] == '\'') && val[len(val)-1] == val[0] {
			val = val[1 : len(val)-1]
		}
		if _, set := os.LookupEnv(key); !set {
			os.Setenv(key, val)
		}
	}
}
