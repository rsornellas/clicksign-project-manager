package project

import "testing"

func TestNameKey(t *testing.T) {
	cases := map[string]string{
		"Projeto Iridium":  "projeto iridium",
		"Projeto Órion":    "projeto orion",
		"AÇÃO Ágil":        "acao agil",
		"Über Straße":      "uber straße",
		"Ñandú São João":   "nandu sao joao",
		"Projeto 2026 – X": "projeto 2026 – x",
		"Øresund Æble":     "øresund æble",
		"🚀 Órion":          "🚀 orion",
		"İstanbul ẞ":       "istanbul ß",
	}
	for name, want := range cases {
		if got := NameKey(name); got != want {
			t.Errorf("NameKey(%q) = %q, want %q", name, got, want)
		}
	}
}
