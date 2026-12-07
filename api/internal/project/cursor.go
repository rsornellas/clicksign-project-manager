package project

import (
	"encoding/base64"
	"encoding/json"
	"errors"
)

type cursor struct {
	NameKey string `json:"name_key"`
	ID      int64  `json:"id"`
}

var errInvalidCursor = errors.New("invalid cursor")

func encodeCursor(c cursor) string {
	raw, _ := json.Marshal(c)
	return base64.RawURLEncoding.EncodeToString(raw)
}

func decodeCursor(value string) (cursor, error) {
	raw, err := base64.RawURLEncoding.DecodeString(value)
	if err != nil {
		return cursor{}, errInvalidCursor
	}
	var c cursor
	if err := json.Unmarshal(raw, &c); err != nil || c.NameKey == "" || c.ID <= 0 {
		return cursor{}, errInvalidCursor
	}
	return c, nil
}
