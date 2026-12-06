package server

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/health"
)

type Options struct {
	DB            health.Pinger
	HealthTimeout time.Duration
	FrontURL      string
	Logger        *slog.Logger
}

func New(opts Options) http.Handler {
	mux := http.NewServeMux()
	mux.Handle("GET /health", health.Handler(opts.DB, opts.HealthTimeout))
	return withRequestLog(opts.Logger, withCORS(opts.FrontURL, mux))
}
