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

type cursor struct {
	Sort      Sort   `json:"sort"`
	NameKey   string `json:"name_key"`
	ID        int64  `json:"id"`
	StartDate string `json:"start_date,omitempty"`
	EndDate   string `json:"end_date,omitempty"`
}

var errInvalidCursor = errors.New("invalid cursor")

func cursorAfter(sort Sort, p Project) cursor {
	c := cursor{Sort: sort, NameKey: p.NameKey, ID: p.ID}
	switch sort {
	case SortRecent:
		c.StartDate = p.StartDate.Format(time.DateOnly)
	case SortEnding:
		c.EndDate = p.EndDate.Format(time.DateOnly)
	}
	return c
}

func encodeCursor(c cursor) string {
	raw, _ := json.Marshal(c)
	return base64.RawURLEncoding.EncodeToString(raw)
}

func decodeCursor(value string, sort Sort) (cursor, error) {
	raw, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil {
		return cursor{}, errInvalidCursor
	}
	var c cursor
	if err := json.Unmarshal(raw, &c); err != nil || c.NameKey == "" || c.ID <= 0 || c.Sort != sort {
		return cursor{}, errInvalidCursor
	}
	date := map[Sort]string{SortRecent: c.StartDate, SortEnding: c.EndDate}
	if value, ok := date[sort]; ok {
		if _, err := time.Parse(time.DateOnly, value); err != nil {
			return cursor{}, errInvalidCursor
		}
	}
	return c, nil
}
