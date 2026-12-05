# Gerenciador de Projetos

Teste técnico para a vaga de Desenvolvedor(a) Fullstack na Clicksign.

- `web/` — frontend (Nuxt 4, SPA)
- `api/` — backend (Rails 8 API) — em construção

## Documentação

- [`docs/specs/`](./docs/specs): uma spec por funcionalidade (problema, histórias, decisões, testes, fora de escopo).
- [`docs/DECISOES.md`](./docs/DECISOES.md): log curto das decisões técnicas.
- [`docs/adr/`](./docs/adr): decisões difíceis de reverter.
- [`GLOSSARY.md`](./GLOSSARY.md): vocabulário do domínio.

## Como trabalho

O teste é feito com apoio de IA (Claude Code), em spec-driven development. A IA trabalha como par crítico, não como autora: ela questiona a spec contra o Figma e a documentação, ajuda a quebrar em tickets e revisa. A implementação é minha.

Cada funcionalidade passa por:

1. **Entrevista**: fecha escopo e vocabulário; termos novos vão para o glossário e decisões difíceis viram ADR.
2. **Spec**: `docs/specs/<funcionalidade>/spec.md`.
3. **Tickets**: fatias verticais em `docs/specs/<funcionalidade>/issues/`, com dependências.
4. **Implementação** com TDD, ticket a ticket: teste vermelho antes do código.
5. **Revisão** contra a spec e os padrões do repo.

Os limites da IA estão no `CLAUDE.md` e em `docs/agents/`. Toda decisão fica registrada em `docs/DECISOES.md` no momento em que é tomada.
