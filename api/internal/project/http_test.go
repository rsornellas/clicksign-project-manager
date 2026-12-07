package project_test

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/rsornellas/clicksign-project-manager/api/internal/project"
	"github.com/rsornellas/clicksign-project-manager/api/internal/server"
	"github.com/rsornellas/clicksign-project-manager/api/internal/testdb"
)

func start(t *testing.T) string {
	t.Helper()
	url, _ := startWithDB(t)
	return url
}

func startWithDB(t *testing.T) (string, *pgxpool.Pool) {
	t.Helper()
	return startAt(t, time.Now)
}

func startOn(t *testing.T, today string) string {
	t.Helper()
	day, err := time.Parse(time.DateOnly, today)
	if err != nil {
		t.Fatal(err)
	}
	url, _ := startAt(t, func() time.Time { return day })
	return url
}

func startAt(t *testing.T, now func() time.Time) (string, *pgxpool.Pool) {
	t.Helper()
	url, pool, _ := startWith(t, now, newFakeStorage())
	return url, pool
}

func startWithStorage(t *testing.T) (string, *fakeStorage) {
	t.Helper()
	url, _, storage := startWith(t, time.Now, newFakeStorage())
	return url, storage
}

func startWith(t *testing.T, now func() time.Time, storage *fakeStorage) (string, *pgxpool.Pool, *fakeStorage) {
	t.Helper()
	pool := testdb.New(t)
	handler := server.New(server.Options{
		DB:            pool,
		HealthTimeout: 2 * time.Second,
		FrontURL:      "http://localhost:3000",
		Logger:        slog.New(slog.NewJSONHandler(io.Discard, nil)),
		Projects:      project.NewHandler(project.NewService(project.NewStore(pool), storage, now)),
	})
	srv := httptest.NewServer(handler)
	t.Cleanup(srv.Close)
	return srv.URL, pool, storage
}

func send(t *testing.T, method, url, body string) (int, string) {
	t.Helper()
	req, err := http.NewRequest(method, url, strings.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := (&http.Client{Timeout: 3 * time.Second}).Do(req)
	if err != nil {
		t.Fatalf("request: %v", err)
	}
	defer res.Body.Close()
	raw, _ := io.ReadAll(res.Body)
	return res.StatusCode, string(raw)
}

func decode(t *testing.T, body string, into any) {
	t.Helper()
	if err := json.Unmarshal([]byte(body), into); err != nil {
		t.Fatalf("body is not JSON: %q", body)
	}
}

func TestCreateReturnsTheProject(t *testing.T) {
	url := start(t)

	status, body := send(t, http.MethodPost, url+"/projects",
		`{"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20"}`)

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201, body %s", status, body)
	}
	var got map[string]any
	decode(t, body, &got)
	want := map[string]any{
		"id":         float64(1),
		"name":       "Projeto Iridium",
		"client":     "Clicksign",
		"start_date": "2026-01-10",
		"end_date":   "2026-03-20",
		"favorite":   false,
		"cover_url":  nil,
	}
	if len(got) != len(want) {
		t.Errorf("body = %v, want %v", got, want)
	}
	for key, value := range want {
		if got[key] != value {
			t.Errorf("%s = %v, want %v", key, got[key], value)
		}
	}
}

func TestCreateRejectsUnreadableBody(t *testing.T) {
	url := start(t)
	valid := `"client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20"`
	bodies := map[string]string{
		"broken JSON":   `{"name":`,
		"wrong type":    `{"name":123,` + valid + `}`,
		"not an object": `[]`,
		"trailing data": `{"name":"Projeto Iridium",` + valid + `}xyz`,
		"too large":     `{"name":"` + strings.Repeat("a", 64<<10) + `",` + valid + `}`,
	}

	for name, body := range bodies {
		status, raw := send(t, http.MethodPost, url+"/projects", body)
		if status != http.StatusBadRequest {
			t.Errorf("%s: status = %d, want 400, body %s", name, status, raw)
		}
	}
}

func TestCreateIgnoresUnknownFields(t *testing.T) {
	url := start(t)

	status, body := send(t, http.MethodPost, url+"/projects",
		`{"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20","color":"blue"}`)

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201, body %s", status, body)
	}
}

type fieldError struct {
	Field   string `json:"field"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

func createErrors(t *testing.T, url, body string) []fieldError {
	t.Helper()
	status, raw := send(t, http.MethodPost, url+"/projects", body)
	if status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422, body %s", status, raw)
	}
	var got struct {
		Errors []fieldError `json:"errors"`
	}
	decode(t, raw, &got)
	return got.Errors
}

func TestCreateRejectsInvalidProject(t *testing.T) {
	url := start(t)
	cases := map[string]struct {
		body string
		want []fieldError
	}{
		"name with one word": {
			`{"name":"Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20"}`,
			[]fieldError{{"name", "two_words", "Por favor, digite ao menos duas palavras"}},
		},
		"blank client": {
			`{"name":"Projeto Iridium","client":"   ","start_date":"2026-01-10","end_date":"2026-03-20"}`,
			[]fieldError{{"client", "required", "Por favor, digite ao menos uma palavra"}},
		},
		"date that does not exist": {
			`{"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-02-30","end_date":"2026-03-20"}`,
			[]fieldError{{"start_date", "invalid_date", "Selecione uma data válida"}},
		},
		"date in another format": {
			`{"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"20/03/2026"}`,
			[]fieldError{{"end_date", "invalid_date", "Selecione uma data válida"}},
		},
		"end before start": {
			`{"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-03-20","end_date":"2026-01-10"}`,
			[]fieldError{{"end_date", "before_start", "Selecione uma data válida"}},
		},
		"everything missing": {
			`{}`,
			[]fieldError{
				{"name", "two_words", "Por favor, digite ao menos duas palavras"},
				{"client", "required", "Por favor, digite ao menos uma palavra"},
				{"start_date", "invalid_date", "Selecione uma data válida"},
				{"end_date", "invalid_date", "Selecione uma data válida"},
			},
		},
	}

	for name, c := range cases {
		got := createErrors(t, url, c.body)
		if len(got) != len(c.want) {
			t.Errorf("%s: errors = %+v, want %+v", name, got, c.want)
			continue
		}
		for i := range c.want {
			if got[i] != c.want[i] {
				t.Errorf("%s: errors = %+v, want %+v", name, got, c.want)
				break
			}
		}
	}
}

func TestCreateTrimsNameAndClient(t *testing.T) {
	url := start(t)

	_, body := send(t, http.MethodPost, url+"/projects",
		`{"name":"  Projeto Iridium ","client":" Clicksign  ","start_date":"2026-01-10","end_date":"2026-03-20"}`)

	var got map[string]any
	decode(t, body, &got)
	if got["name"] != "Projeto Iridium" || got["client"] != "Clicksign" {
		t.Errorf("name = %q, client = %q", got["name"], got["client"])
	}
}

type page struct {
	Data []struct {
		ID   int64  `json:"id"`
		Name string `json:"name"`
	} `json:"data"`
	Meta struct {
		Total      int64   `json:"total"`
		NextCursor *string `json:"next_cursor"`
	} `json:"meta"`
}

func create(t *testing.T, url, name string) {
	t.Helper()
	createDated(t, url, name, "2026-01-10", "2026-03-20")
}

func createDated(t *testing.T, url, name, startDate, endDate string) int64 {
	t.Helper()
	status, body := send(t, http.MethodPost, url+"/projects",
		`{"name":"`+name+`","client":"Clicksign","start_date":"`+startDate+`","end_date":"`+endDate+`"}`)
	if status != http.StatusCreated {
		t.Fatalf("create %q: status = %d, body %s", name, status, body)
	}
	var created struct {
		ID int64 `json:"id"`
	}
	decode(t, body, &created)
	return created.ID
}

func list(t *testing.T, url string) page {
	t.Helper()
	status, body := send(t, http.MethodGet, url, "")
	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	var got page
	decode(t, body, &got)
	return got
}

func names(p page) []string {
	out := []string{}
	for _, item := range p.Data {
		out = append(out, item.Name)
	}
	return out
}

func TestListIsEmptyWithoutProjects(t *testing.T) {
	url := start(t)

	status, body := send(t, http.MethodGet, url+"/projects", "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200", status)
	}
	if body != `{"data":[],"meta":{"total":0,"next_cursor":null}}`+"\n" {
		t.Errorf("body = %s", body)
	}
}

func TestListIsAlphabeticalIgnoringCaseAndAccents(t *testing.T) {
	url := start(t)
	for _, name := range []string{"Projeto Zeta", "projeto beta", "Projeto Órion", "Projeto Alfa", "Projeto Ômega"} {
		create(t, url, name)
	}

	got := list(t, url+"/projects")

	want := "Projeto Alfa,projeto beta,Projeto Ômega,Projeto Órion,Projeto Zeta"
	if strings.Join(names(got), ",") != want {
		t.Errorf("names = %v, want %s", names(got), want)
	}
	if got.Meta.Total != 5 {
		t.Errorf("total = %d, want 5", got.Meta.Total)
	}
}

func TestListBreaksTiesByCreationOrder(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Órion")
	create(t, url, "projeto orion")

	got := list(t, url+"/projects")

	if len(got.Data) != 2 || got.Data[0].ID != 1 || got.Data[1].ID != 2 {
		t.Errorf("data = %+v, want ids 1 then 2", got.Data)
	}
}

func TestListPagesThroughNextCursor(t *testing.T) {
	url := start(t)
	for i := 0; i < 21; i++ {
		create(t, url, "Projeto "+string(rune('A'+i)))
	}

	first := list(t, url+"/projects")

	if len(first.Data) != 20 || first.Meta.NextCursor == nil {
		t.Fatalf("first page has %d items, next_cursor %v", len(first.Data), first.Meta.NextCursor)
	}
	if first.Data[19].Name != "Projeto T" {
		t.Errorf("last of first page = %q", first.Data[19].Name)
	}

	second := list(t, url+"/projects?cursor="+*first.Meta.NextCursor)

	if strings.Join(names(second), ",") != "Projeto U" {
		t.Errorf("second page = %v", names(second))
	}
	if second.Meta.NextCursor != nil {
		t.Errorf("next_cursor = %q, want null", *second.Meta.NextCursor)
	}
	if second.Meta.Total != 21 {
		t.Errorf("total = %d, want 21", second.Meta.Total)
	}
}

func TestListRejectsInvalidCursor(t *testing.T) {
	url := start(t)

	status, body := send(t, http.MethodGet, url+"/projects?cursor=%21%21", "")

	if status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422", status)
	}
	if body != `{"errors":[{"field":"cursor","code":"invalid_cursor","message":"Cursor inválido"}]}`+"\n" {
		t.Errorf("body = %s", body)
	}
}

func TestListSortsByMostRecentStart(t *testing.T) {
	url := start(t)
	createDated(t, url, "Projeto Antigo", "2025-05-01", "2026-12-31")
	createDated(t, url, "Projeto Órion", "2026-02-01", "2026-12-31")
	createDated(t, url, "projeto beta", "2026-02-01", "2026-12-31")
	createDated(t, url, "projeto orion", "2026-02-01", "2026-12-31")
	createDated(t, url, "Projeto Novo", "2026-06-01", "2026-12-31")

	got := list(t, url+"/projects?sort=recent")

	want := "Projeto Novo,projeto beta,Projeto Órion,projeto orion,Projeto Antigo"
	if strings.Join(names(got), ",") != want {
		t.Errorf("names = %v, want %s", names(got), want)
	}
}

func TestListSortsByClosestEndWithEndedLast(t *testing.T) {
	url := startOn(t, "2026-06-15")
	createDated(t, url, "Encerrado Antigo", "2025-01-01", "2025-02-01")
	createDated(t, url, "Termina Depois", "2026-01-01", "2026-09-01")
	createDated(t, url, "Encerrado Ontem", "2026-01-01", "2026-06-14")
	createDated(t, url, "Termina Hoje", "2026-01-01", "2026-06-15")
	createDated(t, url, "Termina Logo B", "2026-01-01", "2026-07-01")
	createDated(t, url, "Termina Logo A", "2026-01-01", "2026-07-01")

	got := list(t, url+"/projects?sort=ending")

	want := "Termina Hoje,Termina Logo A,Termina Logo B,Termina Depois,Encerrado Ontem,Encerrado Antigo"
	if strings.Join(names(got), ",") != want {
		t.Errorf("names = %v, want %s", names(got), want)
	}
}

func TestListEndingUsesTodayInUTC(t *testing.T) {
	saoPaulo := time.FixedZone("BRT", -3*60*60)
	lateEvening := time.Date(2026, 6, 15, 22, 0, 0, 0, saoPaulo)
	url, _ := startAt(t, func() time.Time { return lateEvening })
	createDated(t, url, "Termina Dia 15", "2026-01-01", "2026-06-15")
	createDated(t, url, "Termina Dia 20", "2026-01-01", "2026-06-20")

	got := list(t, url+"/projects?sort=ending")

	want := "Termina Dia 20,Termina Dia 15"
	if strings.Join(names(got), ",") != want {
		t.Errorf("names = %v, want %s", names(got), want)
	}
}

func favorite(t *testing.T, url string, id int64) {
	t.Helper()
	status, body := send(t, http.MethodPatch, url+"/projects/"+strconv.FormatInt(id, 10), `{"favorite":true}`)
	if status != http.StatusOK {
		t.Fatalf("favorite %d: status = %d, body %s", id, status, body)
	}
}

func TestListFiltersFavoritesKeepingTheTotal(t *testing.T) {
	url := startOn(t, "2026-06-15")
	favorite(t, url, createDated(t, url, "Projeto Zeta", "2026-01-01", "2026-07-01"))
	createDated(t, url, "Projeto Beta", "2026-03-01", "2026-06-20")
	favorite(t, url, createDated(t, url, "Projeto Alfa", "2026-02-01", "2026-08-01"))

	for sort, want := range map[string]string{
		"alphabetical": "Projeto Alfa,Projeto Zeta",
		"recent":       "Projeto Alfa,Projeto Zeta",
		"ending":       "Projeto Zeta,Projeto Alfa",
	} {
		got := list(t, url+"/projects?favorite=true&sort="+sort)

		if strings.Join(names(got), ",") != want {
			t.Errorf("%s: names = %v, want %s", sort, names(got), want)
		}
		if got.Meta.Total != 3 {
			t.Errorf("%s: total = %d, want 3", sort, got.Meta.Total)
		}
	}
}

func TestListWalksEveryPageOnceWhileProjectsChange(t *testing.T) {
	for _, sort := range []string{"alphabetical", "recent", "ending"} {
		t.Run(sort, func(t *testing.T) {
			url := startOn(t, "2026-06-15")
			day := func(base time.Time, offset int) string { return base.AddDate(0, 0, offset).Format(time.DateOnly) }
			january := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
			june := time.Date(2026, 6, 1, 0, 0, 0, 0, time.UTC)
			original := map[int64]bool{}
			for i := 0; i < 45; i++ {
				id := createDated(t, url, "Projeto "+strconv.Itoa(i%7), day(january, i%5), day(june, i%9*4))
				original[id] = true
			}

			seen := map[int64]int{}
			next := url + "/projects?sort=" + sort
			for pages := 0; ; pages++ {
				if pages > 5 {
					t.Fatalf("still paging after %d pages", pages)
				}
				got := list(t, next)
				for _, item := range got.Data {
					seen[item.ID]++
				}
				if got.Meta.NextCursor == nil {
					break
				}
				if pages == 0 {
					createDated(t, url, "Projeto 0", day(january, 4), day(june, 0))
					status, body := send(t, http.MethodDelete, url+"/projects/"+strconv.FormatInt(got.Data[0].ID, 10), "")
					if status != http.StatusNoContent {
						t.Fatalf("delete: status = %d, body %s", status, body)
					}
				}
				next = url + "/projects?sort=" + sort + "&cursor=" + *got.Meta.NextCursor
			}

			for id, count := range seen {
				if count > 1 {
					t.Errorf("project %d appeared %d times", id, count)
				}
			}
			for id := range original {
				if seen[id] == 0 {
					t.Errorf("project %d was skipped", id)
				}
			}
		})
	}
}

func TestListRejectsUnknownSort(t *testing.T) {
	url := start(t)

	status, body := send(t, http.MethodGet, url+"/projects?sort=popular", "")

	if status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422", status)
	}
	if body != `{"errors":[{"field":"sort","code":"invalid_sort","message":"Ordenação inválida"}]}`+"\n" {
		t.Errorf("body = %s", body)
	}
}

func TestListRejectsCursorFromAnotherSort(t *testing.T) {
	url := start(t)
	for i := 0; i < 21; i++ {
		create(t, url, "Projeto "+string(rune('A'+i)))
	}
	recent := list(t, url+"/projects?sort=recent")

	status, body := send(t, http.MethodGet, url+"/projects?cursor="+*recent.Meta.NextCursor, "")

	if status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422, body %s", status, body)
	}
	if !strings.Contains(body, `"code":"invalid_cursor"`) {
		t.Errorf("body = %s", body)
	}
}

func TestGetReturnsTheProject(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	status, body := send(t, http.MethodGet, url+"/projects/1", "")

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	want := `{"id":1,"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20","favorite":false,"cover_url":null}` + "\n"
	if body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
}

func TestGetUnknownProjectIsNotFound(t *testing.T) {
	url := start(t)

	for _, id := range []string{"99", "abc", "1.5"} {
		status, body := send(t, http.MethodGet, url+"/projects/"+id, "")
		if status != http.StatusNotFound {
			t.Errorf("%s: status = %d, want 404", id, status)
		}
		if body != `{"error":"not_found"}`+"\n" {
			t.Errorf("%s: body = %s", id, body)
		}
	}
}

func TestPatchChangesOnlyTheFieldsSent(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	status, body := send(t, http.MethodPatch, url+"/projects/1", `{"client":"Acme"}`)

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	want := `{"id":1,"name":"Projeto Iridium","client":"Acme","start_date":"2026-01-10","end_date":"2026-03-20","favorite":false,"cover_url":null}` + "\n"
	if body != want {
		t.Errorf("body = %s, want %s", body, want)
	}
	if _, got := send(t, http.MethodGet, url+"/projects/1", ""); got != want {
		t.Errorf("after GET = %s", got)
	}
}

func patchErrors(t *testing.T, url, body string) []fieldError {
	t.Helper()
	status, raw := send(t, http.MethodPatch, url+"/projects/1", body)
	if status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422, body %s", status, raw)
	}
	var got struct {
		Errors []fieldError `json:"errors"`
	}
	decode(t, raw, &got)
	return got.Errors
}

func TestPatchValidatesTheMergedProject(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	got := patchErrors(t, url, `{"end_date":"2026-01-01"}`)

	want := fieldError{"end_date", "before_start", "Selecione uma data válida"}
	if len(got) != 1 || got[0] != want {
		t.Errorf("errors = %+v, want %+v", got, want)
	}
}

func TestPatchNullErasesRequiredFields(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	got := patchErrors(t, url, `{"name":null,"client":null,"start_date":null,"favorite":null}`)

	want := []fieldError{
		{"name", "two_words", "Por favor, digite ao menos duas palavras"},
		{"client", "required", "Por favor, digite ao menos uma palavra"},
		{"start_date", "invalid_date", "Selecione uma data válida"},
		{"favorite", "required", "Informe se o projeto é favorito"},
	}
	if len(got) != len(want) {
		t.Fatalf("errors = %+v, want %+v", got, want)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Errorf("errors = %+v, want %+v", got, want)
			break
		}
	}
}

func TestPatchNullFavoriteAloneIsRejected(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	got := patchErrors(t, url, `{"favorite":null}`)

	want := fieldError{"favorite", "required", "Informe se o projeto é favorito"}
	if len(got) != 1 || got[0] != want {
		t.Errorf("errors = %+v, want %+v", got, want)
	}
}

func TestPatchWithoutFieldsKeepsTheProject(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")
	_, before := send(t, http.MethodGet, url+"/projects/1", "")

	status, body := send(t, http.MethodPatch, url+"/projects/1", `{}`)

	if status != http.StatusOK || body != before {
		t.Errorf("status = %d, body = %s, want 200 and %s", status, body, before)
	}
}

func TestPatchFavoritesAndUnfavorites(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	for _, favorite := range []bool{true, false} {
		value := strconv.FormatBool(favorite)
		status, body := send(t, http.MethodPatch, url+"/projects/1", `{"favorite":`+value+`}`)
		if status != http.StatusOK {
			t.Fatalf("status = %d, body %s", status, body)
		}
		var got map[string]any
		_, raw := send(t, http.MethodGet, url+"/projects/1", "")
		decode(t, raw, &got)
		if got["favorite"] != favorite {
			t.Errorf("favorite = %v, want %v", got["favorite"], favorite)
		}
	}
}

func TestPatchKeepsFavoriteWhenEditing(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")
	send(t, http.MethodPatch, url+"/projects/1", `{"favorite":true}`)

	_, body := send(t, http.MethodPatch, url+"/projects/1", `{"client":"Acme"}`)

	var got map[string]any
	decode(t, body, &got)
	if got["favorite"] != true {
		t.Errorf("favorite = %v, want true", got["favorite"])
	}
}

func TestPatchUnknownProjectIsNotFound(t *testing.T) {
	url := start(t)

	for _, id := range []string{"99", "abc"} {
		status, _ := send(t, http.MethodPatch, url+"/projects/"+id, `{"client":"Acme"}`)
		if status != http.StatusNotFound {
			t.Errorf("%s: status = %d, want 404", id, status)
		}
	}
}

func TestPatchRejectsUnreadableBody(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")
	bodies := map[string]string{
		"broken JSON":   `{"client":`,
		"wrong type":    `{"favorite":"sim"}`,
		"trailing data": `{"client":"Acme"}xyz`,
	}

	for name, body := range bodies {
		status, raw := send(t, http.MethodPatch, url+"/projects/1", body)
		if status != http.StatusBadRequest {
			t.Errorf("%s: status = %d, want 400, body %s", name, status, raw)
		}
	}
}

func TestPatchRenameMovesTheProjectInTheList(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Alfa")
	create(t, url, "Projeto Beta")

	send(t, http.MethodPatch, url+"/projects/1", `{"name":"  Projeto Zeta "}`)

	got := list(t, url+"/projects")
	if strings.Join(names(got), ",") != "Projeto Beta,Projeto Zeta" {
		t.Errorf("names = %v", names(got))
	}
}

func TestPatchChecksOnlyTheFieldsSent(t *testing.T) {
	url, pool := startWithDB(t)
	_, err := pool.Exec(context.Background(),
		`INSERT INTO projects (name, name_key, client, start_date, end_date) VALUES ('Iridium', 'iridium', '', '2026-01-10', '2026-03-20')`)
	if err != nil {
		t.Fatal(err)
	}

	for _, body := range []string{`{"favorite":true}`, `{"end_date":"2026-04-01"}`} {
		status, raw := send(t, http.MethodPatch, url+"/projects/1", body)
		if status != http.StatusOK {
			t.Errorf("%s: status = %d, want 200, body %s", body, status, raw)
		}
	}

	got := patchErrors(t, url, `{"client":"  "}`)
	want := fieldError{"client", "required", "Por favor, digite ao menos uma palavra"}
	if len(got) != 1 || got[0] != want {
		t.Errorf("errors = %+v, want %+v", got, want)
	}
}

func TestPatchUsesTheLastRepeatedKey(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")

	status, body := send(t, http.MethodPatch, url+"/projects/1", `{"favorite":null,"favorite":true}`)
	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}

	got := patchErrors(t, url, `{"name":"Projeto Zeta","name":null}`)
	if len(got) != 1 || got[0].Code != "two_words" {
		t.Errorf("errors = %+v, want two_words", got)
	}
}

func TestDeleteRemovesTheProject(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")
	create(t, url, "Projeto Órion")

	status, body := send(t, http.MethodDelete, url+"/projects/1", "")

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204, body %s", status, body)
	}
	if body != "" {
		t.Errorf("body = %q, want empty", body)
	}
	got := list(t, url+"/projects")
	if strings.Join(names(got), ",") != "Projeto Órion" || got.Meta.Total != 1 {
		t.Errorf("list = %v, total %d", names(got), got.Meta.Total)
	}
	if status, _ := send(t, http.MethodGet, url+"/projects/1", ""); status != http.StatusNotFound {
		t.Errorf("get after delete: status = %d, want 404", status)
	}
}

func TestDeleteTwiceIsNotFound(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Iridium")
	send(t, http.MethodDelete, url+"/projects/1", "")

	status, body := send(t, http.MethodDelete, url+"/projects/1", "")

	if status != http.StatusNotFound {
		t.Errorf("status = %d, want 404", status)
	}
	if body != `{"error":"not_found"}`+"\n" {
		t.Errorf("body = %s", body)
	}
}

func TestDeleteUnknownProjectIsNotFound(t *testing.T) {
	url := start(t)

	for _, id := range []string{"99", "abc"} {
		status, _ := send(t, http.MethodDelete, url+"/projects/"+id, "")
		if status != http.StatusNotFound {
			t.Errorf("%s: status = %d, want 404", id, status)
		}
	}
}

func TestSearchFindsByNameIgnoringCaseAndAccents(t *testing.T) {
	url := start(t)
	for _, name := range []string{"Projeto Órion", "Campanha ORIONIDAS", "Projeto Alfa", "Orçamento Anual"} {
		create(t, url, name)
	}

	got := list(t, url+"/projects?q=orion")

	want := "Campanha ORIONIDAS,Projeto Órion"
	if strings.Join(names(got), ",") != want {
		t.Errorf("names = %v, want %s", names(got), want)
	}
	if got.Meta.Total != 4 {
		t.Errorf("total = %d, want 4", got.Meta.Total)
	}
}

func TestSearchIgnoresSortAndFavorites(t *testing.T) {
	url := start(t)
	createDated(t, url, "Projeto Órion Beta", "2026-01-01", "2026-02-01")
	favorite(t, url, createDated(t, url, "Projeto Órion Alfa", "2025-01-01", "2026-12-01"))
	createDated(t, url, "Projeto Zeta", "2026-03-01", "2026-04-01")

	for _, params := range []string{"&sort=recent", "&sort=ending", "&sort=foo", "&favorite=true"} {
		got := list(t, url+"/projects?q=orion"+params)

		want := "Projeto Órion Alfa,Projeto Órion Beta"
		if strings.Join(names(got), ",") != want {
			t.Errorf("%s: names = %v, want %s", params, names(got), want)
		}
	}
}

func TestSearchRejectsTermShorterThanThreeCharacters(t *testing.T) {
	url := start(t)

	for _, term := range []string{"a", "or", "%20or%20", "%C3%A7%C3%A3"} {
		status, body := send(t, http.MethodGet, url+"/projects?q="+term, "")

		if status != http.StatusUnprocessableEntity {
			t.Errorf("q=%s: status = %d, want 422", term, status)
			continue
		}
		if body != `{"errors":[{"field":"q","code":"too_short","message":"Digite ao menos 3 caracteres"}]}`+"\n" {
			t.Errorf("q=%s: body = %s", term, body)
		}
	}
}

func TestSearchWithBlankTermListsEverything(t *testing.T) {
	url := start(t)
	create(t, url, "Projeto Zeta")
	create(t, url, "Projeto Alfa")

	for _, term := range []string{"", "%20%20%20"} {
		got := list(t, url+"/projects?sort=alphabetical&q="+term)

		if strings.Join(names(got), ",") != "Projeto Alfa,Projeto Zeta" {
			t.Errorf("q=%q: names = %v", term, names(got))
		}
	}
}

func TestSearchMatchesWildcardsLiterally(t *testing.T) {
	url := start(t)
	for _, name := range []string{"Meta 100% batida", "Meta 1000 batida", "Plano a_b final", "Plano axb final"} {
		create(t, url, name)
	}

	for term, want := range map[string]string{
		"100%25": "Meta 100% batida",
		"a_b":    "Plano a_b final",
	} {
		got := list(t, url+"/projects?q="+term)

		if strings.Join(names(got), ",") != want {
			t.Errorf("q=%s: names = %v, want %s", term, names(got), want)
		}
	}
}

func TestSearchPagesThroughNextCursor(t *testing.T) {
	url := start(t)
	for i := 0; i < 21; i++ {
		create(t, url, "Órion "+string(rune('A'+i)))
	}
	create(t, url, "Projeto Zeta")

	first := list(t, url+"/projects?q=orion")

	if len(first.Data) != 20 || first.Meta.NextCursor == nil {
		t.Fatalf("first page has %d items, next_cursor %v", len(first.Data), first.Meta.NextCursor)
	}
	want := []string{}
	for i := 0; i < 20; i++ {
		want = append(want, "Órion "+string(rune('A'+i)))
	}
	if strings.Join(names(first), ",") != strings.Join(want, ",") {
		t.Errorf("first page = %v", names(first))
	}

	second := list(t, url+"/projects?q=orion&cursor="+*first.Meta.NextCursor)

	if strings.Join(names(second), ",") != "Órion U" {
		t.Errorf("second page = %v", names(second))
	}
	if second.Meta.NextCursor != nil {
		t.Errorf("next_cursor = %q, want null", *second.Meta.NextCursor)
	}
}

func TestSearchRejectsCursorFromAnotherQuery(t *testing.T) {
	url := start(t)
	for i := 0; i < 21; i++ {
		create(t, url, "Órion "+string(rune('A'+i)))
	}
	searchCursor := *list(t, url+"/projects?q=orion").Meta.NextCursor
	listCursor := *list(t, url+"/projects").Meta.NextCursor

	for name, path := range map[string]string{
		"other term":            "/projects?q=rion&cursor=" + searchCursor,
		"list cursor in search": "/projects?q=orion&cursor=" + listCursor,
		"search cursor in list": "/projects?cursor=" + searchCursor,
	} {
		status, body := send(t, http.MethodGet, url+path, "")

		if status != http.StatusUnprocessableEntity || !strings.Contains(body, `"invalid_cursor"`) {
			t.Errorf("%s: status = %d, body %s", name, status, body)
		}
	}
}
