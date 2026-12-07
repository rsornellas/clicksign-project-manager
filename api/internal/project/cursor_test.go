package project

import (
	"encoding/base64"
	"testing"
	"time"
)

func TestCursorRoundTrip(t *testing.T) {
	want := cursor{Sort: SortAlphabetical, NameKey: "projeto órion, \"beta\"", ID: 42, StartDate: time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC), EndDate: time.Date(2026, 3, 20, 0, 0, 0, 0, time.UTC)}

	got, err := decodeCursor(encodeCursor(want), SortAlphabetical, "")

	if err != nil || got != want {
		t.Errorf("decodeCursor(encodeCursor(%+v)) = %+v, %v", want, got, err)
	}
}

func TestDecodeCursorRejectsGarbage(t *testing.T) {
	for _, raw := range []string{"!!", "bm90IGpzb24", "e30", "eyJpZCI6MH0"} {
		if _, err := decodeCursor(raw, SortAlphabetical, ""); err == nil {
			t.Errorf("decodeCursor(%q) accepted", raw)
		}
	}
}

func TestCursorRoundTripKeepsTheDates(t *testing.T) {
	want := cursor{
		Sort:      SortEnding,
		NameKey:   "projeto alfa",
		ID:        7,
		StartDate: time.Date(2026, 2, 1, 0, 0, 0, 0, time.UTC),
		EndDate:   time.Date(2026, 6, 14, 0, 0, 0, 0, time.UTC),
	}

	got, err := decodeCursor(encodeCursor(want), SortEnding, "")

	if err != nil || got != want {
		t.Errorf("decodeCursor(encodeCursor(%+v)) = %+v, %v", want, got, err)
	}
}

func TestDecodeCursorRejectsMissingDate(t *testing.T) {
	raw := base64.RawURLEncoding.EncodeToString([]byte(`{"sort":"recent","name_key":"projeto alfa","id":7,"end_date":"2026-06-14"}`))

	if _, err := decodeCursor(raw, SortRecent, ""); err == nil {
		t.Error("cursor without start_date accepted")
	}
}

func TestCursorRoundTripKeepsTheSearchTerm(t *testing.T) {
	want := cursor{Sort: SortAlphabetical, Term: "orion", NameKey: "projeto orion", ID: 3, StartDate: time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC), EndDate: time.Date(2026, 3, 20, 0, 0, 0, 0, time.UTC)}

	got, err := decodeCursor(encodeCursor(want), SortAlphabetical, "orion")

	if err != nil || got != want {
		t.Errorf("decodeCursor(encodeCursor(%+v)) = %+v, %v", want, got, err)
	}
}
