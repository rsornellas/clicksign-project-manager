# Desenvolvimento

Como rodar a API e o front na máquina e o que roda antes de cada commit.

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

Para o `.env` apontar para o compose, inclusive a Capa no S3 local:

```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/projects?sslmode=disable
FRONT_URL=http://localhost:3000
S3_BUCKET=covers
S3_ENDPOINT=http://localhost:8333
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=local
AWS_SECRET_ACCESS_KEY=local
```

As migrations rodam com o mesmo comando do pipeline, de dentro de `api/` e com o `.env` carregado:

```bash
go run -tags postgres github.com/golang-migrate/migrate/v4/cmd/migrate@v4.20.1 -path migrations -database "$DATABASE_URL" up
```

Os testes da API limpam o banco `projects` a cada teste. Para manter dados entre uma execução e outra, crie outro banco no mesmo Postgres e aponte o `DATABASE_URL` para ele.

Sem `DATABASE_URL` ou `FRONT_URL`, a API não liga e diz qual variável falta. `PORT` (8080) e `LOG_LEVEL` (`info`) têm valor padrão. Os testes leem `TEST_DATABASE_URL`, que por padrão aponta para o Postgres do compose.

## Rodando o front

Pré-requisito: Node 22 (`web/.nvmrc`). Com a API rodando na porta 8080:

```bash
cd web
npm install
NUXT_PUBLIC_API_URL=http://localhost:8080 npm run dev   # http://localhost:3000
npm test                                                # Vitest
```

Os testes montam cada página pela rota, com o store real, contra uma API simulada em [`web/test/fake-api.ts`](../web/test/fake-api.ts). Os testes de verdade contra o banco ficam na API (`OPS-02`, `OPS-03`).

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

No GitHub, os workflows de qualidade rodam só quando a sua pasta muda:

- [`web`](../.github/workflows/web.yml): `lint`, `format:check` e `npm test`, em todo PR e push na `main` que mexe em `web/`;
- [`api`](../.github/workflows/api.yml): `gofmt`, `go vet` e `go test ./...` com um Postgres de serviço, em todo PR que mexe em `api/`. Na `main`, o mesmo workflow roda como primeiro passo do `deploy`.
