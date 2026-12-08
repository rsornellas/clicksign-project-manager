package main

import (
	"log/slog"
	"os"
	"time"

	"github.com/aws/aws-lambda-go/lambda"

	"github.com/rsornellas/clicksign-project-manager/api/internal/probe"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	url := os.Getenv("HEALTH_URL")
	if url == "" {
		logger.Error("HEALTH_URL is required")
		os.Exit(1)
	}

	p := probe.Probe{
		URL:      url,
		Timeout:  4 * time.Second,
		Attempts: 2,
		Wait:     5 * time.Second,
		Logger:   logger,
	}

	lambda.Start(p.Check)
}
