package project

import "testing"

func TestCursorRoundTrip(t *testing.T) {
	want := cursor{NameKey: "projeto órion, \"beta\"", ID: 42}

	got, err := decodeCursor(encodeCursor(want))

	if err != nil || got != want {
		t.Errorf("decodeCursor(encodeCursor(%+v)) = %+v, %v", want, got, err)
	}
}

func TestDecodeCursorRejectsGarbage(t *testing.T) {
	for _, raw := range []string{"!!", "bm90IGpzb24", "e30", "eyJpZCI6MH0"} {
		if _, err := decodeCursor(raw); err == nil {
			t.Errorf("decodeCursor(%q) accepted", raw)
		}
	}
}
