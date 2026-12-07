package apierror

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/rsornellas/clicksign-project-manager/api/internal/logging"
)

type FieldError struct {
	Field   string `json:"field"`
	Code    string `json:"code"`
	Message string `json:"message"`
}

type Validation []FieldError

func (v Validation) Error() string {
	return "validation failed"
}

var ErrNotFound = errors.New("not found")

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func BadRequest(w http.ResponseWriter) {
	writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_body"})
}

func Write(w http.ResponseWriter, r *http.Request, err error) {
	if errors.Is(err, ErrNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found"})
		return
	}
	var validation Validation
	if errors.As(err, &validation) {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]Validation{"errors": validation})
		return
	}
	logging.FromContext(r.Context()).Error("request failed", "error", err)
	writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "internal"})
}
