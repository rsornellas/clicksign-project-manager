package probe_test

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/probe"
)

func newProbe(url string) probe.Probe {
	return probe.Probe{
		URL:      url,
		Timeout:  time.Second,
		Attempts: 2,
		Wait:     time.Millisecond,
		Logger:   slog.New(slog.NewJSONHandler(io.Discard, nil)),
	}
}

func TestHealthyAPIPasses(t *testing.T) {
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))
	defer api.Close()

	if err := newProbe(api.URL).Check(context.Background()); err != nil {
		t.Fatalf("Check() = %v, want nil", err)
	}
}

func TestAPIFailingEveryAttemptFails(t *testing.T) {
	calls := 0
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	defer api.Close()

	if err := newProbe(api.URL).Check(context.Background()); err == nil {
		t.Fatal("Check() = nil, want an error")
	}
	if calls != 2 {
		t.Errorf("calls = %d, want 2", calls)
	}
}

func TestAPIRecoveringOnSecondAttemptPasses(t *testing.T) {
	calls := 0
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if calls == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer api.Close()

	if err := newProbe(api.URL).Check(context.Background()); err != nil {
		t.Fatalf("Check() = %v, want nil", err)
	}
	if calls != 2 {
		t.Errorf("calls = %d, want 2", calls)
	}
}

func TestProbeWaitsBetweenAttempts(t *testing.T) {
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusServiceUnavailable)
	}))
	defer api.Close()

	p := newProbe(api.URL)
	p.Wait = 200 * time.Millisecond
	start := time.Now()
	p.Check(context.Background())

	if elapsed := time.Since(start); elapsed < 200*time.Millisecond {
		t.Errorf("took %v, want at least the 200ms wait", elapsed)
	}
}

func TestSlowAPIFails(t *testing.T) {
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		select {
		case <-time.After(time.Second):
		case <-r.Context().Done():
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer api.Close()

	p := newProbe(api.URL)
	p.Timeout = 50 * time.Millisecond

	if err := p.Check(context.Background()); err == nil {
		t.Fatal("Check() = nil, want an error")
	}
}

func TestEachAttemptIsLogged(t *testing.T) {
	calls := 0
	api := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if calls == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer api.Close()

	var logs bytes.Buffer
	p := newProbe(api.URL)
	p.Logger = slog.New(slog.NewJSONHandler(&logs, nil))
	p.Check(context.Background())

	var lines []map[string]any
	for _, raw := range bytes.Split(bytes.TrimSpace(logs.Bytes()), []byte("\n")) {
		var line map[string]any
		if err := json.Unmarshal(raw, &line); err != nil {
			t.Fatalf("log line %q is not JSON: %v", raw, err)
		}
		lines = append(lines, line)
	}

	want := []struct{ attempt, status float64 }{{1, 503}, {2, 200}}
	if len(lines) != len(want) {
		t.Fatalf("got %d log lines, want %d: %s", len(lines), len(want), logs.String())
	}
	for i, w := range want {
		if lines[i]["attempt"] != w.attempt || lines[i]["status"] != w.status {
			t.Errorf("line %d = %v, want attempt %v and status %v", i, lines[i], w.attempt, w.status)
		}
		if _, ok := lines[i]["duration_ms"]; !ok {
			t.Errorf("line %d has no duration_ms: %v", i, lines[i])
		}
	}
}
