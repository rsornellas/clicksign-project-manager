package project

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"time"
)

type Sort string

const (
	SortAlphabetical Sort = "alphabetical"
	SortRecent       Sort = "recent"
	SortEnding       Sort = "ending"
)

var sorts = map[Sort]bool{SortAlphabetical: true, SortRecent: true, SortEnding: true}

type cursor struct {
	Sort      Sort
	NameKey   string
	ID        int64
	StartDate time.Time
	EndDate   time.Time
}

type cursorJSON struct {
	Sort      Sort   `json:"sort"`
	NameKey   string `json:"name_key"`
	ID        int64  `json:"id"`
	StartDate string `json:"start_date"`
	EndDate   string `json:"end_date"`
}

var errInvalidCursor = errors.New("invalid cursor")

func cursorAfter(sort Sort, p Project) cursor {
	return cursor{Sort: sort, NameKey: p.NameKey, ID: p.ID, StartDate: p.StartDate, EndDate: p.EndDate}
}

func encodeCursor(c cursor) string {
	raw, _ := json.Marshal(cursorJSON{
		Sort:      c.Sort,
		NameKey:   c.NameKey,
		ID:        c.ID,
		StartDate: c.StartDate.Format(time.DateOnly),
		EndDate:   c.EndDate.Format(time.DateOnly),
	})
	return base64.RawURLEncoding.EncodeToString(raw)
}

func decodeCursor(value string, sort Sort) (cursor, error) {
	raw, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil {
		return cursor{}, errInvalidCursor
	}
	var c cursorJSON
	if err := json.Unmarshal(raw, &c); err != nil || c.NameKey == "" || c.ID <= 0 || c.Sort != sort {
		return cursor{}, errInvalidCursor
	}
	start, startErr := time.Parse(time.DateOnly, c.StartDate)
	end, endErr := time.Parse(time.DateOnly, c.EndDate)
	if startErr != nil || endErr != nil {
		return cursor{}, errInvalidCursor
	}
	return cursor{Sort: c.Sort, NameKey: c.NameKey, ID: c.ID, StartDate: start, EndDate: end}, nil
}
