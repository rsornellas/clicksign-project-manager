package server_test

import (
	"bufio"
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/rsornellas/clicksign-project-manager/api/internal/health"
	"github.com/rsornellas/clicksign-project-manager/api/internal/server"
)

const frontURL = "http://localhost:3000"

func testDatabaseURL() string {
	if url := os.Getenv("TEST_DATABASE_URL"); url != "" {
		return url
	}
	return "postgres://postgres:postgres@localhost:5432/projects?sslmode=disable"
}

func newPool(t *testing.T) *pgxpool.Pool {
	t.Helper()
	pool, err := pgxpool.New(context.Background(), testDatabaseURL())
	if err != nil {
		t.Fatalf("pool: %v", err)
	}
	t.Cleanup(pool.Close)
	return pool
}

type app struct {
	url  string
	logs *bytes.Buffer
}

func start(t *testing.T, db health.Pinger, healthTimeout time.Duration) app {
	t.Helper()
	logs := &bytes.Buffer{}
	handler := server.New(server.Options{
		DB:            db,
		HealthTimeout: healthTimeout,
		FrontURL:      frontURL,
		Logger:        slog.New(slog.NewJSONHandler(logs, nil)),
		Projects:      http.NotFoundHandler(),
	})
	srv := httptest.NewServer(handler)
	t.Cleanup(srv.Close)
	return app{url: srv.URL, logs: logs}
}

func do(t *testing.T, req *http.Request) (*http.Response, string) {
	t.Helper()
	client := &http.Client{Timeout: 3 * time.Second}
	res, err := client.Do(req)
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	defer res.Body.Close()
	body, _ := io.ReadAll(res.Body)
	return res, string(body)
}

func get(t *testing.T, url string) (*http.Response, string) {
	t.Helper()
	req, err := http.NewRequest(http.MethodGet, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	return do(t, req)
}

func TestHealthIsOKWhenDatabaseResponds(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)

	res, body := get(t, a.url+"/health")

	if res.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", res.StatusCode, body)
	}
	if body != `{"status":"ok"}`+"\n" {
		t.Errorf("body = %q", body)
	}
}

func TestHealthIsUnavailableWhenDatabaseIsDown(t *testing.T) {
	pool := newPool(t)
	pool.Close()
	a := start(t, pool, 2*time.Second)

	res, body := get(t, a.url+"/health")

	if res.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", res.StatusCode)
	}
	if body != `{"status":"unavailable"}`+"\n" {
		t.Errorf("body = %q", body)
	}
}

type hangingDB struct{}

func (hangingDB) Ping(ctx context.Context) error {
	<-ctx.Done()
	return ctx.Err()
}

func TestHealthGivesUpWhenDatabaseDoesNotAnswerInTime(t *testing.T) {
	a := start(t, hangingDB{}, 50*time.Millisecond)

	began := time.Now()
	res, _ := get(t, a.url+"/health")

	if res.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("status = %d, want 503", res.StatusCode)
	}
	if elapsed := time.Since(began); elapsed > time.Second {
		t.Errorf("took %s, timeout was not applied", elapsed)
	}
}

func TestEveryResponseCarriesARequestID(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)

	for _, path := range []string{"/health", "/missing"} {
		res, _ := get(t, a.url+path)
		if res.Header.Get("X-Request-Id") == "" {
			t.Errorf("%s: missing X-Request-Id", path)
		}
	}
}

func TestRequestIDIsNewForEachRequest(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)

	first, _ := get(t, a.url+"/health")
	second, _ := get(t, a.url+"/health")

	if first.Header.Get("X-Request-Id") == second.Header.Get("X-Request-Id") {
		t.Errorf("same id twice: %s", first.Header.Get("X-Request-Id"))
	}
}

func TestRequestIDSentByClientIsIgnored(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)
	req, _ := http.NewRequest(http.MethodGet, a.url+"/health", nil)
	req.Header.Set("X-Request-Id", "forged")

	res, _ := do(t, req)

	if id := res.Header.Get("X-Request-Id"); id == "forged" || id == "" {
		t.Errorf("X-Request-Id = %q, want a new id", id)
	}
}

func logLines(t *testing.T, logs *bytes.Buffer) []map[string]any {
	t.Helper()
	var lines []map[string]any
	scanner := bufio.NewScanner(bytes.NewReader(logs.Bytes()))
	for scanner.Scan() {
		var line map[string]any
		if err := json.Unmarshal(scanner.Bytes(), &line); err != nil {
			t.Fatalf("log line is not JSON: %s", scanner.Text())
		}
		lines = append(lines, line)
	}
	return lines
}

func TestRequestIsLoggedWithItsID(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)

	res, _ := get(t, a.url+"/health")

	id := res.Header.Get("X-Request-Id")
	for _, line := range logLines(t, a.logs) {
		if line["request_id"] == id && line["method"] == "GET" && line["path"] == "/health" && line["status"] == float64(200) {
			return
		}
	}
	t.Errorf("no access log for request %s in %s", id, a.logs)
}

func TestHealthFailureIsLoggedWithTheRequestID(t *testing.T) {
	pool := newPool(t)
	pool.Close()
	a := start(t, pool, 2*time.Second)

	res, _ := get(t, a.url+"/health")

	id := res.Header.Get("X-Request-Id")
	for _, line := range logLines(t, a.logs) {
		if line["request_id"] == id && line["level"] == "ERROR" && line["error"] != nil {
			return
		}
	}
	t.Errorf("no error log for request %s in %s", id, a.logs)
}

func requestFrom(t *testing.T, method, url, origin string) *http.Request {
	t.Helper()
	req, err := http.NewRequest(method, url, nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Origin", origin)
	return req
}

func TestCORSAllowsTheFront(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)

	res, _ := do(t, requestFrom(t, http.MethodGet, a.url+"/health", frontURL))

	if got := res.Header.Get("Access-Control-Allow-Origin"); got != frontURL {
		t.Errorf("Access-Control-Allow-Origin = %q, want %q", got, frontURL)
	}
	if got := res.Header.Get("Access-Control-Expose-Headers"); got != "X-Request-Id" {
		t.Errorf("Access-Control-Expose-Headers = %q", got)
	}
}

func TestCORSRefusesOtherOrigins(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)

	res, _ := do(t, requestFrom(t, http.MethodGet, a.url+"/health", "https://evil.example"))

	if got := res.Header.Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("Access-Control-Allow-Origin = %q, want none", got)
	}
}

func TestCORSAnswersPreflightFromTheFront(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)
	req := requestFrom(t, http.MethodOptions, a.url+"/projects/1", frontURL)
	req.Header.Set("Access-Control-Request-Method", http.MethodPatch)

	res, _ := do(t, req)

	if res.StatusCode != http.StatusNoContent {
		t.Fatalf("status = %d, want 204", res.StatusCode)
	}
	if got := res.Header.Get("Access-Control-Allow-Origin"); got != frontURL {
		t.Errorf("Access-Control-Allow-Origin = %q", got)
	}
	if got := res.Header.Get("Access-Control-Allow-Methods"); got != "GET, POST, PATCH, DELETE" {
		t.Errorf("Access-Control-Allow-Methods = %q", got)
	}
	if got := res.Header.Get("Access-Control-Allow-Headers"); got != "Content-Type" {
		t.Errorf("Access-Control-Allow-Headers = %q", got)
	}
}

func TestCORSPreflightFromOtherOriginGetsNoPermission(t *testing.T) {
	a := start(t, newPool(t), 2*time.Second)
	req := requestFrom(t, http.MethodOptions, a.url+"/projects/1", "https://evil.example")
	req.Header.Set("Access-Control-Request-Method", http.MethodDelete)

	res, _ := do(t, req)

	if got := res.Header.Get("Access-Control-Allow-Origin"); got != "" {
		t.Errorf("Access-Control-Allow-Origin = %q, want none", got)
	}
	if got := res.Header.Get("Access-Control-Allow-Methods"); got != "" {
		t.Errorf("Access-Control-Allow-Methods = %q, want none", got)
	}
}

type panickingDB struct{}

func (panickingDB) Ping(context.Context) error {
	panic("boom")
}

func TestPanicBecomes500AndIsLoggedWithTheRequestID(t *testing.T) {
	a := start(t, panickingDB{}, 2*time.Second)

	res, body := get(t, a.url+"/health")

	if res.StatusCode != http.StatusInternalServerError {
		t.Fatalf("status = %d, want 500", res.StatusCode)
	}
	if strings.Contains(body, "boom") {
		t.Errorf("body leaks panic detail: %q", body)
	}
	id := res.Header.Get("X-Request-Id")
	var panicLogged, accessLogged bool
	for _, line := range logLines(t, a.logs) {
		if line["request_id"] != id {
			continue
		}
		if line["level"] == "ERROR" && line["panic"] == "boom" {
			panicLogged = true
		}
		if line["msg"] == "request" && line["status"] == float64(500) {
			accessLogged = true
		}
	}
	if !panicLogged || !accessLogged {
		t.Errorf("panic logged %v, access logged %v, logs %s", panicLogged, accessLogged, a.logs)
	}
}
