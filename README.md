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

O teste é feito com apoio de IA (Claude Code), em spec-driven development. Cada funcionalidade passa por:

1. **Entrevista** (`/grill-with-docs`): fecha escopo e vocabulário; termos novos vão para o glossário e decisões difíceis viram ADR.
2. **Spec** (`/to-spec`): grava `docs/specs/<funcionalidade>/spec.md`.
3. **Tickets** (`/to-tickets`): fatias verticais em `docs/specs/<funcionalidade>/issues/`, com dependências.
4. **Implementação** com TDD, ticket a ticket.
5. **Revisão** (`/code-review`) contra a spec e os padrões do repo.
