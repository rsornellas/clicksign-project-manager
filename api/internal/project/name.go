package project

import (
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"
)

func NameKey(name string) string {
	var key strings.Builder
	for _, r := range name {
		base, _ := utf8.DecodeRuneInString(norm.NFD.String(string(r)))
		key.WriteRune(unicode.ToLower(base))
	}
	return key.String()
}
