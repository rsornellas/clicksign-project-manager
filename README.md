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

## Quality gate

Antes de cada commit, um hook local confere os arquivos que estão no stage:

- [Husky](https://typicode.github.io/husky/) instala o hook `pre-commit` do Git.
- [lint-staged](https://github.com/lint-staged/lint-staged) roda as ferramentas só nos arquivos staged:
  - `.ts`, `.js`, `.mjs` e `.vue` do `web/`: `eslint --fix` e depois `prettier --write`;
  - `.json` e `.css` do `web/`: `prettier --write`.
- [ESLint](https://eslint.org/) via [`@nuxt/eslint`](https://eslint.nuxt.com/), que já conhece os auto-imports do Nuxt, Vue e TypeScript. Ele cuida só da qualidade do código.
- [Prettier](https://prettier.io/) cuida da formatação. O `eslint-config-prettier` desliga as regras de estilo do ESLint para os dois não brigarem.

Se o ESLint encontrar um erro que não sabe corrigir sozinho, o commit é barrado. Testes e typecheck ficam fora do hook para o commit continuar rápido.

O hook se instala com `npm install` na raiz do repositório. Para rodar as ferramentas no projeto inteiro:

```bash
cd web
npm run lint          # ESLint
npm run lint:fix      # ESLint corrigindo o que der
npm run format        # Prettier formatando
npm run format:check  # Prettier só conferindo
```

No GitHub, o workflow [`web`](./.github/workflows/web.yml) roda `lint`, `format:check` e `npm test` no projeto inteiro em todo PR para a `main` e em todo push nela, sempre que algo em `web/` muda.

Quando a API Rails entrar, ela ganha a própria config do lint-staged, com RuboCop.
