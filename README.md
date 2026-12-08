# Gerenciador de Projetos

Teste técnico para a vaga de Desenvolvedor(a) Fullstack na Clicksign.

[Demo](https://clicksign-project-manager-six.vercel.app) · [Arquitetura](./ARQUITETURA.md) · [Decisões](./docs/DECISOES.md) · [Specs](./docs/specs)

<img src="docs/assets/hld-light.png" width="720" alt="Visão geral: o navegador fala com a API Go no Lambda, que usa o S3 para as Capas, o Postgres no Neon e o CloudWatch para logs e alarmes; os erros do front vão ao PostHog">

No ar: front em https://clicksign-project-manager-six.vercel.app e API em `https://fhu6cjbjehxjw3nxiexdvrpjzi0efktm.lambda-url.us-east-1.on.aws`.

- `web/` — frontend (Nuxt 4, SPA), na Vercel
- `api/` — backend (Go), no AWS Lambda — cria, lista, busca, edita, favorita e remove Projetos, com Capa no S3
- `infra/` — infraestrutura da AWS em Terraform

## Arquitetura

<img src="docs/architecture/v1.png" alt="Arquitetura: navegador, API Go no Lambda com handler, service, store e storage, S3 das Capas, Postgres no Neon, deploy pelo GitHub Actions com OIDC, infra em Terraform, e a observabilidade: vigia agendado, alarmes do CloudWatch com e-mail pelo SNS e erros do front no PostHog">

Toda request passa por handler (HTTP), service (regras de negócio) e store (acesso ao banco), nessa ordem. Só o store conhece o banco. A Capa vai do navegador direto ao S3, por URL pré-assinada. O GitHub Actions entra na AWS por OIDC, roda as migrations e publica a versão nova. O Terraform cuida da infra. Um 5xx da API ou um `/health` que não responde ao vigia vira e-mail; um erro no navegador vai ao PostHog com o `request_id`, que leva ao log da request. Os fluxos passo a passo e o porquê de cada decisão estão no [`ARQUITETURA.md`](./ARQUITETURA.md).

Destaques:

- **Paginação por cursor**, não por offset: criar ou remover um Projeto enquanto alguém rola a lista não pula nem repete item (`API-02`).
- **A Capa vai direto ao S3** por URL pré-assinada, sem passar pelo limite de 6 MB do Lambda. A API só aceita chaves que ela mesma gerou e confere o tamanho e a assinatura PNG ou JPEG antes de gravar (`API-31`, `API-34`).
- **A Capa que sai é apagada do S3** ao trocar, tirar ou remover o Projeto, depois do banco gravar. Se o S3 falhar, o Projeto fica salvo e a falha vai para o log (`API-87`).
- **Deploy sem chave guardada:** o GitHub Actions entra na AWS por OIDC. Cada deploy publica uma versão imutável do Lambda, e o alias volta sozinho se o `/health` falhar (`OPS-38`, `OPS-24`).
- **Decisões rastreáveis:** cada decisão tem um id e um status em [`docs/DECISOES.md`](./docs/DECISOES.md), e o mesmo id aparece nas specs, nos PRs e no `ARQUITETURA.md`.

## Stack

| Camada | Tecnologia                                | Onde roda                 |
| ------ | ----------------------------------------- | ------------------------- |
| Front  | Nuxt 4 (SPA), Pinia, Zod, Tailwind v4     | Vercel                    |
| API    | Go, `net/http`, sqlc, pgx                 | AWS Lambda (Function URL) |
| Banco  | PostgreSQL                                | Neon                      |
| Capas  | S3, com URL pré-assinada                  | AWS                       |
| Infra  | Terraform                                 | AWS `us-east-1`           |
| CI/CD  | GitHub Actions, com OIDC na AWS           | GitHub                    |
| Testes | Vitest e `@nuxt/test-utils`, `go test`    | local e CI                |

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

## Estrutura do repositório

```
web/
├── app/pages/          # rotas: listagem, Busca, novo e edição
├── app/components/     # card, formulário, modal de Remoção, topbar
├── app/stores/         # store Pinia de Projetos, o único que fala com a API
├── app/schemas/        # validação do formulário com Zod
└── test/               # API simulada e helpers dos testes de página
api/
├── cmd/api/            # main: o mesmo binário roda local e no Lambda (Web Adapter)
├── internal/project/   # handler, service, store e queries (sqlc)
├── internal/storage/   # cliente S3: assina, confere e apaga Capas
├── internal/server/    # roteador, CORS e log por request
└── migrations/         # SQL do golang-migrate
infra/                  # Terraform: Lambda, bucket das Capas, OIDC, orçamento
docs/                   # decisões, specs, ADRs e diagramas
```

## Infra e deploy

A infra da AWS fica em `infra/`, em Terraform, na região `us-east-1`. O estado mora num bucket S3 criado por uma planta separada, `infra/bootstrap/`, que roda uma vez só.

Do zero, com uma conta AWS logada na CLI:

```bash
terraform -chdir=infra/bootstrap init && terraform -chdir=infra/bootstrap apply
TF_VAR_alert_email=<e-mail> terraform -chdir=infra init
TF_VAR_alert_email=<e-mail> terraform -chdir=infra apply
```

O primeiro `apply` da planta principal precisa ser local, porque é ele que cria o OIDC do GitHub. Depois, o GitHub precisa de:

- secrets `DATABASE_URL` (pooler do Neon), `DATABASE_URL_UNPOOLED` (conexão direta, para migrations) e `ALERT_EMAIL`;
- variables `AWS_ROLE_READ_ARN` e `AWS_ROLE_WRITE_ARN` (saídas do `apply`) e `FRONT_URL` (o domínio da Vercel, sem barra no fim).

Na Vercel, o front precisa de `NUXT_PUBLIC_API_URL` com o endereço do Lambda, do tipo Config: a URL da API não é segredo, o navegador chama ela direto (`OPS-21`).

A partir daí, tudo passa pelo GitHub Actions, que entra na AWS por OIDC, sem chave guardada:

- PR que mexe em `infra/`: o workflow [`infra`](./.github/workflows/infra.yml) roda `fmt`, `validate` e `plan` com a role de leitura.
- Push na `main` que mexe em `api/` ou `infra/`: o workflow [`deploy`](./.github/workflows/deploy.yml) roda os testes, o `terraform apply`, as migrations, publica uma versão nova do Lambda, vira o alias `live` e chama o `/health`. Se o `/health` falhar, o alias volta para a versão anterior. Também roda pelo botão Run workflow, só na `main` (`OPS-57`).

Para trocar a senha do banco: troque no Neon, atualize o secret `DATABASE_URL` (e o `DATABASE_URL_UNPOOLED`) e rode o deploy na mão: Actions > deploy > Run workflow na `main`, ou `gh workflow run deploy.yml --ref main`. Vale o mesmo para qualquer secret ou variável do GitHub.

## Alarmes

Os alarmes chegam por e-mail no `ALERT_EMAIL`, por um tópico SNS. No primeiro `apply`, a AWS manda um e-mail de confirmação da assinatura, que precisa ser aceito uma vez.

| Alarme | Dispara quando |
|---|---|
| `project-manager-api-5xx` | A API devolveu um 5xx em 5 minutos (`OPS-66`). |
| `project-manager-api-probe-errors` | O vigia, que chama o `/health` a cada 30 minutos, não recebeu 200 em duas tentativas (`OPS-67`). |

Na primeira criação do vigia, o Scheduler o chama na hora, ainda com o código provisório, e chega um ALARM falso seguido do OK (`OPS-78`).

Ao receber um (`OPS-70`):

1. Houve deploy pouco antes? Volte o alias primeiro e investigue depois:
   ```bash
   aws lambda update-alias --function-name project-manager-api --name live --function-version <versão anterior>
   ```
   A versão anterior aparece no log do job de deploy ("alias estava na N") ou em `aws lambda list-versions-by-function --function-name project-manager-api`.
2. Sem deploy recente, o rollback não ajuda: a causa está fora do código. Procure os erros no CloudWatch Logs Insights, no grupo `/aws/lambda/project-manager-api`, pelo horário do alarme:
   ```
   fields @timestamp, request_id, method, path, status, error
   | filter status >= 500 or level = "ERROR"
   | sort @timestamp desc
   ```
   O `request_id` leva a todas as linhas da mesma request. Para o vigia, o grupo é `/aws/lambda/project-manager-api-probe`, com o status e o erro de cada tentativa.
3. Confira o Neon (projeto fora do ar ou senha trocada) e o S3.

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

- [`web`](./.github/workflows/web.yml): `lint`, `format:check` e `npm test`, em todo PR e push na `main` que mexe em `web/`;
- [`api`](./.github/workflows/api.yml): `gofmt`, `go vet` e `go test ./...` com um Postgres de serviço, em todo PR que mexe em `api/`. Na `main`, o mesmo workflow roda como primeiro passo do `deploy`.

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

Os testes montam cada página pela rota, com o store real, contra uma API simulada em [`web/test/fake-api.ts`](./web/test/fake-api.ts). Os testes de verdade contra o banco ficam na API (`OPS-02`, `OPS-03`).
