# Gerenciador de Projetos

Teste técnico para a vaga de Desenvolvedor(a) Fullstack na Clicksign.

<img src="docs/assets/hld-light.png" width="720" alt="Visão geral: o navegador fala com a API Go no Lambda, que usa o S3 para as Capas, o Postgres no Neon e os logs no CloudWatch">

- `web/` — frontend (Nuxt 4, SPA)
- `api/` — backend (Go) — em construção: esqueleto com `/health`, configuração, logs e CORS

## Arquitetura

<img src="docs/architecture/v1.png" alt="Arquitetura: navegador, API Go no Lambda com handler, service, store e storage, S3 das Capas, Postgres no Neon, deploy pelo GitHub Actions com OIDC e infra em Terraform">

Toda request passa por handler (garçom), service (cozinheiro) e store (despenseiro). Só o store conhece o banco. A Capa vai do navegador direto ao S3, por URL pré-assinada. O GitHub Actions entra na AWS por OIDC, roda as migrations e publica a versão nova. O Terraform cuida da infra. Os fluxos passo a passo e o porquê de cada decisão estão no [`ARQUITETURA.md`](./ARQUITETURA.md).

## Documentação

Ordem de leitura:

1. [`ARQUITETURA.md`](./ARQUITETURA.md): visão geral, estado atual, decisões estruturais e onde está a prova de cada requisito do teste.
2. [`docs/DECISOES.md`](./docs/DECISOES.md): todas as decisões técnicas, uma por linha, com id (`API-02`) e status (`implementada`, `decidida`, `evolução`, `risco`).
3. [`docs/specs/`](./docs/specs): uma spec por funcionalidade (problema, histórias, decisões, testes, fora de escopo).
4. [`docs/adr/`](./docs/adr): decisões difíceis de reverter.
5. [`GLOSSARY.md`](./GLOSSARY.md): vocabulário do domínio.

Agentes de IA: ver [`AGENTS.md`](./AGENTS.md).

## Como trabalho

O teste é feito com apoio de IA (Claude Code), em spec-driven development. A IA escreve o código. O meu papel é definir a estrutura e decidir: cada ponto é discutido com ela pelos trade-offs antes de virar spec, e eu reviso o que ela entrega. Ela também questiona a spec contra o Figma e a documentação e ajuda a quebrar em tickets.

Cada funcionalidade passa por:

1. **Entrevista**: fecha escopo e vocabulário; termos novos vão para o glossário e decisões difíceis viram ADR.
2. **Spec**: `docs/specs/<funcionalidade>/spec.md`.
3. **Tickets**: fatias verticais em `docs/specs/<funcionalidade>/issues/`, com dependências.
4. **Implementação** com TDD, ticket a ticket: teste vermelho antes do código.
5. **Revisão** contra a spec e os padrões do repo.

Os limites da IA estão no `CLAUDE.md` e em `docs/agents/`. Toda decisão fica registrada em `docs/DECISOES.md` no momento em que é tomada, e as estruturais também entram no `ARQUITETURA.md`.

## Rodando a API

Pré-requisitos: Go (versão do `api/go.mod`) e Docker.

```bash
docker compose -f api/compose.yaml up -d --wait   # Postgres e S3 local (SeaweedFS)
cd api
go test ./...                                     # testes contra o Postgres do compose
cp .env.example .env                              # preencha DATABASE_URL e FRONT_URL
set -a && source .env && set +a && go run ./cmd/api
curl -i localhost:8080/health
```

Sem `DATABASE_URL` ou `FRONT_URL`, a API não liga e diz qual variável falta. `PORT` (8080) e `LOG_LEVEL` (`info`) têm valor padrão. Os testes leem `TEST_DATABASE_URL`, que por padrão aponta para o Postgres do compose.

## Quality gate

Antes de cada commit, um hook local confere os arquivos que estão no stage:

- [Husky](https://typicode.github.io/husky/) instala o hook `pre-commit` do Git.
- [lint-staged](https://github.com/lint-staged/lint-staged) roda as ferramentas só nos arquivos staged. Cada pasta tem a própria config (`web/.lintstagedrc.mjs` e `api/.lintstagedrc.mjs`), e cada tarefa roda dentro da pasta da sua config:
  - `.ts`, `.js`, `.mjs` e `.vue` do `web/`: `eslint --fix` e depois `prettier --write`;
  - `.json` e `.css` do `web/`: `prettier --write`;
  - `.go` do `api/`: `gofmt -w` e depois `go vet ./...`.
- [ESLint](https://eslint.org/) via [`@nuxt/eslint`](https://eslint.nuxt.com/), que já conhece os auto-imports do Nuxt, Vue e TypeScript. Ele cuida só da qualidade do código.
- [Prettier](https://prettier.io/) cuida da formatação. O `eslint-config-prettier` desliga as regras de estilo do ESLint para os dois não brigarem.
- No Go, só ferramentas que já vêm com a linguagem: `gofmt` formata e `go vet` acha erros comuns.

Se o ESLint ou o `go vet` encontrarem um erro que não sabem corrigir sozinhos, o commit é barrado. Testes e typecheck ficam fora do hook para o commit continuar rápido.

O hook se instala com `npm install` na raiz do repositório. Para rodar as ferramentas no projeto inteiro:

```bash
cd web
npm run lint          # ESLint
npm run lint:fix      # ESLint corrigindo o que der
npm run format        # Prettier formatando
npm run format:check  # Prettier só conferindo

cd api
gofmt -l .            # lista arquivos fora do formato (gofmt -w . corrige)
go vet ./...
```

No GitHub, dois workflows rodam em todo PR para a `main` e em todo push nela, cada um só quando a sua pasta muda:

- [`web`](./.github/workflows/web.yml): `lint`, `format:check` e `npm test`, quando algo em `web/` muda;
- [`api`](./.github/workflows/api.yml): `gofmt`, `go vet` e `go test ./...` com um Postgres de serviço, quando algo em `api/` muda.
