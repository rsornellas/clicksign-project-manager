package project_test

import (
	"context"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"testing"
	"time"
)

var uploadKey = regexp.MustCompile(`^uploads/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`)

func TestUploadReturnsPresignedPost(t *testing.T) {
	url, storage := startWithStorage(t)

	status, body := send(t, http.MethodPost, url+"/uploads", `{"content_type":"image/png"}`)

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	var got struct {
		Key    string            `json:"key"`
		URL    string            `json:"url"`
		Fields map[string]string `json:"fields"`
	}
	decode(t, body, &got)
	if !uploadKey.MatchString(got.Key) {
		t.Errorf("key = %q, want uploads/<uuid>", got.Key)
	}
	if got.URL != "http://s3.test/covers-bucket" || got.Fields["key"] != got.Key {
		t.Errorf("url = %q, fields = %v, want the presigned post for %q", got.URL, got.Fields, got.Key)
	}
	want := presignedUpload{key: got.Key, contentType: "image/png", maxBytes: 5 << 20, expires: 5 * time.Minute}
	if len(storage.uploads) != 1 || storage.uploads[0] != want {
		t.Errorf("presigned = %+v, want %+v", storage.uploads, want)
	}
}

func TestUploadRejectsTypeThatIsNotPngOrJpeg(t *testing.T) {
	url, storage := startWithStorage(t)

	for _, contentType := range []string{"image/gif", "image/svg+xml", "application/pdf", ""} {
		status, body := send(t, http.MethodPost, url+"/uploads", `{"content_type":"`+contentType+`"}`)

		if status != http.StatusUnprocessableEntity {
			t.Errorf("%q: status = %d, want 422, body %s", contentType, status, body)
			continue
		}
		var got struct {
			Errors []fieldError `json:"errors"`
		}
		decode(t, body, &got)
		want := fieldError{"content_type", "cover_invalid_type", "Escolha uma imagem .jpg ou .png de até 5 MB"}
		if len(got.Errors) != 1 || got.Errors[0] != want {
			t.Errorf("%q: errors = %+v, want %+v", contentType, got.Errors, want)
		}
	}
	if len(storage.uploads) != 0 {
		t.Errorf("presigned %d uploads, want none", len(storage.uploads))
	}
}

var pngHeader = []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n', 0, 0, 0, 0x0d}

func uploaded(t *testing.T, url string, storage *fakeStorage, content []byte) string {
	t.Helper()
	status, body := send(t, http.MethodPost, url+"/uploads", `{"content_type":"image/png"}`)
	if status != http.StatusOK {
		t.Fatalf("upload: status = %d, body %s", status, body)
	}
	var got struct {
		Key string `json:"key"`
	}
	decode(t, body, &got)
	storage.put(got.Key, content)
	return got.Key
}

func projectWithCover(key string) string {
	return `{"name":"Projeto Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20","cover_key":"` + key + `"}`
}

func TestCreateWithCoverMovesItAndReturnsItsURL(t *testing.T) {
	url, storage := startWithStorage(t)
	key := uploaded(t, url, storage, pngHeader)
	cover := "covers/" + strings.TrimPrefix(key, "uploads/")

	status, body := send(t, http.MethodPost, url+"/projects", projectWithCover(key))

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201, body %s", status, body)
	}
	var created struct {
		ID       int64   `json:"id"`
		CoverURL *string `json:"cover_url"`
	}
	decode(t, body, &created)
	want := "http://s3.test/covers-bucket/" + cover + "?expires=1h0m0s"
	if created.CoverURL == nil || *created.CoverURL != want {
		t.Errorf("cover_url = %v, want %q", created.CoverURL, want)
	}
	if !storage.has(cover) || storage.has(key) {
		t.Errorf("objects = %v, want only %q", storage.objects, cover)
	}

	_, body = send(t, http.MethodGet, url+"/projects/"+strconv.FormatInt(created.ID, 10), "")
	var fetched struct {
		CoverURL *string `json:"cover_url"`
	}
	decode(t, body, &fetched)
	if fetched.CoverURL == nil || *fetched.CoverURL != want {
		t.Errorf("after reload cover_url = %v, want %q", fetched.CoverURL, want)
	}

	_, body = send(t, http.MethodGet, url+"/projects", "")
	var listed struct {
		Data []struct {
			CoverURL *string `json:"cover_url"`
		} `json:"data"`
	}
	decode(t, body, &listed)
	if len(listed.Data) != 1 || listed.Data[0].CoverURL == nil || *listed.Data[0].CoverURL != want {
		t.Errorf("listed = %+v, want cover_url %q", listed.Data, want)
	}
}

func TestCreateRejectsInvalidCover(t *testing.T) {
	url, storage := startWithStorage(t)
	cases := map[string]struct {
		key  func() string
		want fieldError
	}{
		"key outside uploads": {
			func() string { return "covers/1783e8da-f08e-4d04-a44e-ed9432e1857a" },
			fieldError{"cover_key", "cover_not_found", "Envie a imagem de novo"},
		},
		"key that is a URL": {
			func() string { return "https://example.com/cat.png" },
			fieldError{"cover_key", "cover_not_found", "Envie a imagem de novo"},
		},
		"key with path traversal": {
			func() string { return "uploads/../covers/1783e8da-f08e-4d04-a44e-ed9432e1857a" },
			fieldError{"cover_key", "cover_not_found", "Envie a imagem de novo"},
		},
		"file that never reached the storage": {
			func() string { return "uploads/1783e8da-f08e-4d04-a44e-ed9432e1857a" },
			fieldError{"cover_key", "cover_not_found", "Envie a imagem de novo"},
		},
		"file larger than 5 MB": {
			func() string { return uploaded(t, url, storage, append(pngHeader, make([]byte, 5<<20)...)) },
			fieldError{"cover_key", "cover_too_large", "Escolha uma imagem .jpg ou .png de até 5 MB"},
		},
		"file that is not PNG nor JPEG": {
			func() string { return uploaded(t, url, storage, []byte("GIF89a\x01\x00\x01\x00\x00\x00")) },
			fieldError{"cover_key", "cover_invalid_type", "Escolha uma imagem .jpg ou .png de até 5 MB"},
		},
		"empty file": {
			func() string { return uploaded(t, url, storage, nil) },
			fieldError{"cover_key", "cover_invalid_type", "Escolha uma imagem .jpg ou .png de até 5 MB"},
		},
	}

	for name, c := range cases {
		got := createErrors(t, url, projectWithCover(c.key()))
		if len(got) != 1 || got[0] != c.want {
			t.Errorf("%s: errors = %+v, want %+v", name, got, c.want)
		}
	}
	for key := range storage.objects {
		if strings.HasPrefix(key, "covers/") {
			t.Errorf("rejected cover was moved to %q", key)
		}
	}
}

func TestCreateAcceptsJpegCover(t *testing.T) {
	url, storage := startWithStorage(t)
	key := uploaded(t, url, storage, []byte{0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 'J', 'F', 'I', 'F', 0, 1})

	status, body := send(t, http.MethodPost, url+"/projects", projectWithCover(key))

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201, body %s", status, body)
	}
}

func TestCreateKeepsTheProjectWhenTheUploadCannotBeDeleted(t *testing.T) {
	url, storage := startWithStorage(t)
	key := uploaded(t, url, storage, pngHeader)
	storage.failDelete = true

	status, body := send(t, http.MethodPost, url+"/projects", projectWithCover(key))

	if status != http.StatusCreated {
		t.Fatalf("status = %d, want 201, body %s", status, body)
	}
	if !storage.has("covers/" + strings.TrimPrefix(key, "uploads/")) {
		t.Errorf("objects = %v, want the cover in covers/", storage.objects)
	}
}

func TestCreateRejectsCoverAlreadyInUse(t *testing.T) {
	url, storage := startWithStorage(t)
	key := uploaded(t, url, storage, pngHeader)
	storage.failDelete = true
	if status, body := send(t, http.MethodPost, url+"/projects", projectWithCover(key)); status != http.StatusCreated {
		t.Fatalf("first: status = %d, body %s", status, body)
	}

	got := createErrors(t, url, projectWithCover(key))

	want := fieldError{"cover_key", "cover_in_use", "Envie a imagem de novo"}
	if len(got) != 1 || got[0] != want {
		t.Errorf("errors = %+v, want %+v", got, want)
	}
	if !storage.has("covers/" + strings.TrimPrefix(key, "uploads/")) {
		t.Errorf("objects = %v, the first Project lost its cover", storage.objects)
	}
}

func TestCreateWithInvalidFieldsKeepsTheUploadForTheNextTry(t *testing.T) {
	url, storage := startWithStorage(t)
	key := uploaded(t, url, storage, pngHeader)

	createErrors(t, url, `{"name":"Iridium","client":"Clicksign","start_date":"2026-01-10","end_date":"2026-03-20","cover_key":"`+key+`"}`)

	if !storage.has(key) {
		t.Fatalf("objects = %v, want the upload untouched", storage.objects)
	}
	status, body := send(t, http.MethodPost, url+"/projects", projectWithCover(key))
	if status != http.StatusCreated {
		t.Errorf("second try: status = %d, want 201, body %s", status, body)
	}
}

func TestCreateLosingTheRaceForACoverKeepsTheWinnersCover(t *testing.T) {
	storage := newFakeStorage()
	url, pool, _ := startWith(t, time.Now, storage)
	key := uploaded(t, url, storage, pngHeader)
	cover := "covers/" + strings.TrimPrefix(key, "uploads/")
	storage.onCopy = func(to string) {
		_, err := pool.Exec(context.Background(),
			`INSERT INTO projects (name, name_key, client, start_date, end_date, cover_key)
			 VALUES ('Projeto Vencedor', 'projeto vencedor', 'Clicksign', '2026-01-10', '2026-03-20', $1)`, to)
		if err != nil {
			t.Errorf("concurrent insert: %v", err)
		}
	}

	got := createErrors(t, url, projectWithCover(key))

	want := fieldError{"cover_key", "cover_in_use", "Envie a imagem de novo"}
	if len(got) != 1 || got[0] != want {
		t.Errorf("errors = %+v, want %+v", got, want)
	}
	if !storage.has(cover) {
		t.Errorf("objects = %v, the winner lost its cover", storage.objects)
	}
}

func coverOf(uploadKey string) string {
	return "covers/" + strings.TrimPrefix(uploadKey, "uploads/")
}

func createdWithCover(t *testing.T, url string, storage *fakeStorage) (string, string) {
	t.Helper()
	key := uploaded(t, url, storage, pngHeader)
	status, body := send(t, http.MethodPost, url+"/projects", projectWithCover(key))
	if status != http.StatusCreated {
		t.Fatalf("create: status = %d, body %s", status, body)
	}
	var created struct {
		ID int64 `json:"id"`
	}
	decode(t, body, &created)
	return url + "/projects/" + strconv.FormatInt(created.ID, 10), coverOf(key)
}

func coverURLOf(t *testing.T, body string) *string {
	t.Helper()
	var got struct {
		CoverURL *string `json:"cover_url"`
	}
	decode(t, body, &got)
	return got.CoverURL
}

func TestUpdateWithNewCoverSwapsItAndDeletesTheOldOne(t *testing.T) {
	url, storage := startWithStorage(t)
	projectURL, old := createdWithCover(t, url, storage)
	key := uploaded(t, url, storage, pngHeader)

	status, body := send(t, http.MethodPatch, projectURL, `{"cover_key":"`+key+`"}`)

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	want := "http://s3.test/covers-bucket/" + coverOf(key) + "?expires=1h0m0s"
	if got := coverURLOf(t, body); got == nil || *got != want {
		t.Errorf("cover_url = %v, want %q", got, want)
	}
	if storage.has(old) || !storage.has(coverOf(key)) || storage.has(key) {
		t.Errorf("objects = %v, want only %q", storage.objects, coverOf(key))
	}
	_, body = send(t, http.MethodGet, projectURL, "")
	if got := coverURLOf(t, body); got == nil || *got != want {
		t.Errorf("after reload cover_url = %v, want %q", got, want)
	}
}

func TestUpdateWithNullCoverTakesItOffAndDeletesItFromTheStorage(t *testing.T) {
	url, storage := startWithStorage(t)
	projectURL, old := createdWithCover(t, url, storage)

	status, body := send(t, http.MethodPatch, projectURL, `{"cover_key":null}`)

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	if got := coverURLOf(t, body); got != nil {
		t.Errorf("cover_url = %q, want null", *got)
	}
	if storage.has(old) {
		t.Errorf("objects = %v, want %q deleted", storage.objects, old)
	}
	_, body = send(t, http.MethodGet, projectURL, "")
	if got := coverURLOf(t, body); got != nil {
		t.Errorf("after reload cover_url = %q, want null", *got)
	}
}

func TestUpdateWithoutCoverKeepsTheCover(t *testing.T) {
	url, storage := startWithStorage(t)
	projectURL, cover := createdWithCover(t, url, storage)

	status, body := send(t, http.MethodPatch, projectURL, `{"name":"Projeto Xenon"}`)

	if status != http.StatusOK {
		t.Fatalf("status = %d, want 200, body %s", status, body)
	}
	want := "http://s3.test/covers-bucket/" + cover + "?expires=1h0m0s"
	if got := coverURLOf(t, body); got == nil || *got != want {
		t.Errorf("cover_url = %v, want %q", got, want)
	}
	if !storage.has(cover) {
		t.Errorf("objects = %v, want %q kept", storage.objects, cover)
	}
}

func TestUpdateRejectsCoverKeyThatIsNotAnUpload(t *testing.T) {
	url, storage := startWithStorage(t)
	projectURL, cover := createdWithCover(t, url, storage)

	for _, key := range []string{"", cover} {
		status, body := send(t, http.MethodPatch, projectURL, `{"cover_key":"`+key+`"}`)

		if status != http.StatusUnprocessableEntity {
			t.Errorf("%q: status = %d, want 422, body %s", key, status, body)
			continue
		}
		var got struct {
			Errors []fieldError `json:"errors"`
		}
		decode(t, body, &got)
		want := fieldError{"cover_key", "cover_not_found", "Envie a imagem de novo"}
		if len(got.Errors) != 1 || got.Errors[0] != want {
			t.Errorf("%q: errors = %+v, want %+v", key, got.Errors, want)
		}
	}
	if !storage.has(cover) {
		t.Errorf("objects = %v, want %q kept", storage.objects, cover)
	}
	_, body := send(t, http.MethodGet, projectURL, "")
	if got := coverURLOf(t, body); got == nil {
		t.Error("after reload cover_url = null, want the cover kept")
	}
}

func TestUpdateLosingTheRaceForACoverKeepsBothCovers(t *testing.T) {
	storage := newFakeStorage()
	url, pool, _ := startWith(t, time.Now, storage)
	projectURL, current := createdWithCover(t, url, storage)
	key := uploaded(t, url, storage, pngHeader)
	storage.onCopy = func(to string) {
		_, err := pool.Exec(context.Background(),
			`INSERT INTO projects (name, name_key, client, start_date, end_date, cover_key)
			 VALUES ('Projeto Vencedor', 'projeto vencedor', 'Clicksign', '2026-01-10', '2026-03-20', $1)`, to)
		if err != nil {
			t.Errorf("concurrent insert: %v", err)
		}
	}

	status, body := send(t, http.MethodPatch, projectURL, `{"cover_key":"`+key+`"}`)

	if status != http.StatusUnprocessableEntity {
		t.Fatalf("status = %d, want 422, body %s", status, body)
	}
	var got struct {
		Errors []fieldError `json:"errors"`
	}
	decode(t, body, &got)
	want := fieldError{"cover_key", "cover_in_use", "Envie a imagem de novo"}
	if len(got.Errors) != 1 || got.Errors[0] != want {
		t.Errorf("errors = %+v, want %+v", got.Errors, want)
	}
	if !storage.has(current) || !storage.has(coverOf(key)) {
		t.Errorf("objects = %v, want %q and the winner's %q kept", storage.objects, current, coverOf(key))
	}
	_, body = send(t, http.MethodGet, projectURL, "")
	wantURL := "http://s3.test/covers-bucket/" + current + "?expires=1h0m0s"
	if got := coverURLOf(t, body); got == nil || *got != wantURL {
		t.Errorf("after reload cover_url = %v, want %q", got, wantURL)
	}
}

func TestDeleteRemovesTheCoverFromTheStorage(t *testing.T) {
	url, storage := startWithStorage(t)
	projectURL, cover := createdWithCover(t, url, storage)

	status, body := send(t, http.MethodDelete, projectURL, "")

	if status != http.StatusNoContent {
		t.Fatalf("status = %d, want 204, body %s", status, body)
	}
	if storage.has(cover) {
		t.Errorf("objects = %v, want %q deleted", storage.objects, cover)
	}
}
