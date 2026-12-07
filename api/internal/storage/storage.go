package storage

import "errors"

var ErrNotFound = errors.New("object not found")

type Upload struct {
	Key    string
	URL    string
	Fields map[string]string
}

type Object struct {
	Size int64
	Head []byte
}
