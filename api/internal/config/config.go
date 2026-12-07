package config

import (
	"errors"
	"fmt"
	"log/slog"
	"net/url"
)

type Config struct {
	DatabaseURL string
	FrontURL    string
	S3Bucket    string
	S3Endpoint  string
	Port        string
	LogLevel    slog.Level
}

func Load(getenv func(string) string) (Config, error) {
	var errs []error

	required := func(name string) string {
		value := getenv(name)
		if value == "" {
			errs = append(errs, fmt.Errorf("%s is required", name))
		}
		return value
	}

	cfg := Config{
		DatabaseURL: required("DATABASE_URL"),
		FrontURL:    required("FRONT_URL"),
		S3Bucket:    required("S3_BUCKET"),
		S3Endpoint:  getenv("S3_ENDPOINT"),
		Port:        withDefault(getenv("PORT"), "8080"),
	}

	if cfg.FrontURL != "" && !isOrigin(cfg.FrontURL) {
		errs = append(errs, fmt.Errorf("FRONT_URL %q must be an origin like https://front.example, without path or trailing slash", cfg.FrontURL))
	}

	level := withDefault(getenv("LOG_LEVEL"), "info")
	if err := cfg.LogLevel.UnmarshalText([]byte(level)); err != nil {
		errs = append(errs, fmt.Errorf("LOG_LEVEL %q is invalid: use debug, info, warn or error", level))
	}

	return cfg, errors.Join(errs...)
}

func withDefault(value, fallback string) string {
	if value == "" {
		return fallback
	}
	return value
}

func isOrigin(value string) bool {
	u, err := url.Parse(value)
	if err != nil {
		return false
	}
	return (u.Scheme == "http" || u.Scheme == "https") &&
		u.Host != "" && u.User == nil && u.Path == "" &&
		u.RawQuery == "" && !u.ForceQuery && u.Fragment == ""
}
