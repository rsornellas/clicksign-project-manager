package project

import (
	"encoding/json"
	"io"
	"net/http"
	"strconv"
	"time"

	"github.com/rsornellas/clicksign-project-manager/api/internal/apierror"
)

const maxBodyBytes = 64 << 10

type projectJSON struct {
	ID        int64   `json:"id"`
	Name      string  `json:"name"`
	Client    string  `json:"client"`
	StartDate string  `json:"start_date"`
	EndDate   string  `json:"end_date"`
	Favorite  bool    `json:"favorite"`
	CoverURL  *string `json:"cover_url"`
}

func toJSON(p Project) projectJSON {
	return projectJSON{
		ID:        p.ID,
		Name:      p.Name,
		Client:    p.Client,
		StartDate: p.StartDate.Format(time.DateOnly),
		EndDate:   p.EndDate.Format(time.DateOnly),
		Favorite:  p.Favorite,
	}
}

type Handler struct {
	service *Service
	mux     *http.ServeMux
}

func NewHandler(service *Service) *Handler {
	h := &Handler{service: service, mux: http.NewServeMux()}
	h.mux.HandleFunc("GET /projects", h.list)
	h.mux.HandleFunc("POST /projects", h.create)
	h.mux.HandleFunc("GET /projects/{id}", h.get)
	h.mux.HandleFunc("PATCH /projects/{id}", h.update)
	h.mux.HandleFunc("DELETE /projects/{id}", h.delete)
	return h
}

func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h.mux.ServeHTTP(w, r)
}

func (h *Handler) create(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Name      string `json:"name"`
		Client    string `json:"client"`
		StartDate string `json:"start_date"`
		EndDate   string `json:"end_date"`
	}
	if !decodeBody(w, r, &body) {
		return
	}
	created, err := h.service.Create(r.Context(), NewProject(body))
	if err != nil {
		apierror.Write(w, r, err)
		return
	}
	writeJSON(w, http.StatusCreated, toJSON(created))
}

func decodeBody(w http.ResponseWriter, r *http.Request, into any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, maxBodyBytes))
	if err := decoder.Decode(into); err != nil || decoder.Decode(&struct{}{}) != io.EOF {
		apierror.BadRequest(w)
		return false
	}
	return true
}

func projectID(w http.ResponseWriter, r *http.Request) (int64, bool) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		apierror.Write(w, r, apierror.ErrNotFound)
		return 0, false
	}
	return id, true
}

func (h *Handler) get(w http.ResponseWriter, r *http.Request) {
	id, ok := projectID(w, r)
	if !ok {
		return
	}
	project, err := h.service.Get(r.Context(), id)
	if err != nil {
		apierror.Write(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, toJSON(project))
}

func (h *Handler) update(w http.ResponseWriter, r *http.Request) {
	id, ok := projectID(w, r)
	if !ok {
		return
	}
	var body struct {
		Name      Optional[string] `json:"name"`
		Client    Optional[string] `json:"client"`
		StartDate Optional[string] `json:"start_date"`
		EndDate   Optional[string] `json:"end_date"`
		Favorite  Optional[bool]   `json:"favorite"`
	}
	if !decodeBody(w, r, &body) {
		return
	}
	updated, err := h.service.Update(r.Context(), id, Patch(body))
	if err != nil {
		apierror.Write(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, toJSON(updated))
}

func (h *Handler) delete(w http.ResponseWriter, r *http.Request) {
	id, ok := projectID(w, r)
	if !ok {
		return
	}
	if err := h.service.Delete(r.Context(), id); err != nil {
		apierror.Write(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type pageJSON struct {
	Data []projectJSON `json:"data"`
	Meta struct {
		Total      int64   `json:"total"`
		NextCursor *string `json:"next_cursor"`
	} `json:"meta"`
}

func (h *Handler) list(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	page, err := h.service.List(r.Context(), ListParams{
		Sort:          Sort(query.Get("sort")),
		FavoritesOnly: query.Get("favorite") == "true",
		Term:          query.Get("q"),
		Cursor:        query.Get("cursor"),
	})
	if err != nil {
		apierror.Write(w, r, err)
		return
	}
	body := pageJSON{Data: make([]projectJSON, len(page.Projects))}
	for i, p := range page.Projects {
		body.Data[i] = toJSON(p)
	}
	body.Meta.Total = page.Total
	body.Meta.NextCursor = page.NextCursor
	writeJSON(w, http.StatusOK, body)
}

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}
