package config_test

import (
	"log/slog"
	"strings"
	"testing"

	"github.com/rsornellas/clicksign-project-manager/api/internal/config"
)

func env(values map[string]string) func(string) string {
	return func(key string) string { return values[key] }
}

func complete() map[string]string {
	return map[string]string{
		"DATABASE_URL": "postgres://localhost/projects",
		"FRONT_URL":    "http://localhost:3000",
		"S3_BUCKET":    "covers",
	}
}

func TestLoadRefusesMissingRequiredVariable(t *testing.T) {
	for _, name := range []string{"DATABASE_URL", "FRONT_URL", "S3_BUCKET"} {
		t.Run(name, func(t *testing.T) {
			values := complete()
			delete(values, name)

			_, err := config.Load(env(values))

			if err == nil {
				t.Fatalf("expected error without %s", name)
			}
			if !strings.Contains(err.Error(), name) {
				t.Fatalf("error %q does not name %s", err, name)
			}
		})
	}
}

func TestLoadNamesEveryMissingVariable(t *testing.T) {
	_, err := config.Load(env(map[string]string{}))

	if err == nil {
		t.Fatal("expected error with empty environment")
	}
	for _, name := range []string{"DATABASE_URL", "FRONT_URL", "S3_BUCKET"} {
		if !strings.Contains(err.Error(), name) {
			t.Errorf("error %q does not name %s", err, name)
		}
	}
}

func TestLoadUsesDefaults(t *testing.T) {
	cfg, err := config.Load(env(complete()))

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.Port != "8080" {
		t.Errorf("Port = %q, want 8080", cfg.Port)
	}
	if cfg.LogLevel != slog.LevelInfo {
		t.Errorf("LogLevel = %v, want info", cfg.LogLevel)
	}
	if cfg.S3Endpoint != "" {
		t.Errorf("S3Endpoint = %q, want empty to use AWS", cfg.S3Endpoint)
	}
}

func TestLoadReadsValues(t *testing.T) {
	values := complete()
	values["PORT"] = "9090"
	values["LOG_LEVEL"] = "debug"
	values["S3_ENDPOINT"] = "http://localhost:8333"

	cfg, err := config.Load(env(values))

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.S3Bucket != "covers" || cfg.S3Endpoint != "http://localhost:8333" {
		t.Errorf("S3Bucket = %q, S3Endpoint = %q", cfg.S3Bucket, cfg.S3Endpoint)
	}
	if cfg.DatabaseURL != values["DATABASE_URL"] || cfg.FrontURL != values["FRONT_URL"] {
		t.Errorf("got %+v", cfg)
	}
	if cfg.Port != "9090" {
		t.Errorf("Port = %q, want 9090", cfg.Port)
	}
	if cfg.LogLevel != slog.LevelDebug {
		t.Errorf("LogLevel = %v, want debug", cfg.LogLevel)
	}
}

func TestLoadRefusesInvalidLogLevel(t *testing.T) {
	values := complete()
	values["LOG_LEVEL"] = "loud"

	_, err := config.Load(env(values))

	if err == nil || !strings.Contains(err.Error(), "LOG_LEVEL") {
		t.Fatalf("expected LOG_LEVEL error, got %v", err)
	}
}

func TestLoadRefusesFrontURLThatIsNotAnOrigin(t *testing.T) {
	for _, value := range []string{
		"http://localhost:3000/",
		"https://front.example/app",
		"localhost:3000",
		"front.example",
		"http://localhost:3000?x=1",
	} {
		t.Run(value, func(t *testing.T) {
			values := complete()
			values["FRONT_URL"] = value

			_, err := config.Load(env(values))

			if err == nil || !strings.Contains(err.Error(), "FRONT_URL") {
				t.Fatalf("expected FRONT_URL error, got %v", err)
			}
		})
	}
}

func TestLoadAcceptsFrontURLWithPort(t *testing.T) {
	values := complete()
	values["FRONT_URL"] = "https://front.example:8443"

	cfg, err := config.Load(env(values))

	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if cfg.FrontURL != "https://front.example:8443" {
		t.Errorf("FrontURL = %q", cfg.FrontURL)
	}
}
