package probe

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"
	"time"
)

type Probe struct {
	URL      string
	Timeout  time.Duration
	Attempts int
	Wait     time.Duration
	Logger   *slog.Logger
}

func (p Probe) Check(ctx context.Context) error {
	var err error
	for attempt := 1; attempt <= p.Attempts; attempt++ {
		if attempt > 1 {
			select {
			case <-time.After(p.Wait):
			case <-ctx.Done():
				return ctx.Err()
			}
		}

		start := time.Now()
		var status int
		status, err = p.call(ctx)
		attrs := []any{"attempt", attempt, "status", status, "duration_ms", time.Since(start).Milliseconds()}
		if err == nil {
			p.Logger.Info("health check", attrs...)
			return nil
		}
		p.Logger.Warn("health check", append(attrs, "error", err.Error())...)
	}
	return err
}

func (p Probe) call(ctx context.Context) (int, error) {
	ctx, cancel := context.WithTimeout(ctx, p.Timeout)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.URL, nil)
	if err != nil {
		return 0, err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return 0, err
	}
	res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return res.StatusCode, fmt.Errorf("status %d", res.StatusCode)
	}
	return res.StatusCode, nil
}
