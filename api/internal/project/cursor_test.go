package project

import "testing"

func TestCursorRoundTrip(t *testing.T) {
	want := cursor{Sort: SortAlphabetical, NameKey: "projeto órion, \"beta\"", ID: 42}

	got, err := decodeCursor(encodeCursor(want), SortAlphabetical)

	if err != nil || got != want {
		t.Errorf("decodeCursor(encodeCursor(%+v)) = %+v, %v", want, got, err)
	}
}

func TestDecodeCursorRejectsGarbage(t *testing.T) {
	for _, raw := range []string{"!!", "bm90IGpzb24", "e30", "eyJpZCI6MH0"} {
		if _, err := decodeCursor(raw, SortAlphabetical); err == nil {
			t.Errorf("decodeCursor(%q) accepted", raw)
		}
	}
}

func TestCursorRoundTripKeepsTheDateOfEachSort(t *testing.T) {
	for _, want := range []cursor{
		{Sort: SortRecent, NameKey: "projeto alfa", ID: 7, StartDate: "2026-02-01"},
		{Sort: SortEnding, NameKey: "projeto alfa", ID: 7, EndDate: "2026-06-14"},
	} {
		got, err := decodeCursor(encodeCursor(want), want.Sort)

		if err != nil || got != want {
			t.Errorf("decodeCursor(encodeCursor(%+v)) = %+v, %v", want, got, err)
		}
	}
}

func TestDecodeCursorRejectsMissingDate(t *testing.T) {
	for _, sort := range []Sort{SortRecent, SortEnding} {
		raw := encodeCursor(cursor{Sort: sort, NameKey: "projeto alfa", ID: 7})

		if _, err := decodeCursor(raw, sort); err == nil {
			t.Errorf("%s: cursor without date accepted", sort)
		}
	}
}
