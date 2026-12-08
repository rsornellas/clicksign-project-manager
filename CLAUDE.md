# Gestor de projetos

Teste técnico Clicksign. CRUD de Projetos com busca, favoritos e capa.
`web/`: Nuxt 4 SPA (`ssr: false`). `api/`: Go, no AWS Lambda; cria, lista (três Ordenações, Filtro de Favoritos e paginação por cursor), busca por nome, edita, favorita e remove Projetos, e recebe, troca e tira a Capa, apagando do S3 a que sai. `infra/`: Terraform.

## Comandos

- Testes do front: `cd web && npm test`
- Dev: `cd web && npm run dev` (API em `NUXT_PUBLIC_API_URL`, padrão `http://localhost:8080`)
- Build: `cd web && npm run build`
- Lint: `cd web && npm run lint` (`lint:fix` corrige)
- Formatação: `cd web && npm run format` (`format:check` só confere)
- Banco e S3 locais da API: `docker compose -f api/compose.yaml up -d --wait`
- Testes da API: `cd api && go test ./...` (precisa do Postgres do compose)
- Lint e formatação da API: `cd api && go vet ./...` e `gofmt -l .` (`gofmt -w .` corrige)
- SQL da API: `cd api && go run github.com/sqlc-dev/sqlc/cmd/sqlc@v1.31.1 generate` depois de mudar `queries.sql` ou uma migration (`diff` só confere)
- Dev da API: `cd api && go run ./cmd/api`, com as variáveis do `api/.env.example`
- Infra: `terraform -chdir=infra fmt -check -recursive`, `validate` e `plan` (o `plan` precisa de `TF_VAR_alert_email` e credencial da AWS). O `apply` roda pelo pipeline na `main`.

O pre-commit (Husky + lint-staged) roda ESLint e Prettier nos arquivos staged do `web/` e `gofmt` + `go vet` nos do `api/`. O CI roda lint, format:check e test do front (`.github/workflows/web.yml`) e gofmt, `sqlc diff`, vet e test da API (`.github/workflows/api.yml`) nos PRs. Não existe typecheck configurado. Não invente comando.

## Fluxo de trabalho

O autor define a estrutura e decide cada ponto pelos trade-offs (arquitetura, operação, falhas). Antes de virar spec, cada decisão é discutida com ele, com a opinião dele primeiro. O agente implementa seguindo estas regras, questiona a spec contra o Figma, quebra tickets e revisa.

## Regras

- O Figma vale sobre qualquer decisão. Se uma decisão contradiz o Figma, pergunte.
- Código sem comentários e sem TODO. O porquê vai para `docs/DECISOES.md`.
- Toda decisão nova entra em `docs/DECISOES.md` na hora: uma linha curta com o próximo id da seção e o status. Se for estrutural, entra também uma linha no `ARQUITETURA.md` citando o id. Ao implementar, o status vira `implementada` e a linha ganha o caminho do código.
- TDD em toda feature e bugfix: teste vermelho antes do código.
- Testes no nível mais alto: página montada pela rota com o store real. Componente não ganha teste isolado se a página cobre.
- O front fala com os dados só pelas actions do store Pinia de projetos. Ao ligar a API, só o store muda.
- Use os termos do `GLOSSARY.md` (Projeto, Capa, Tirar a Capa, Favorito, Remoção).
- Commits em Conventional Commits com escopo: `feat(web):`, `feat(api):`, `test(web):`, `docs:`. Uma branch por mudança (`feat/<slug>`, `docs/<slug>`) e PR para a `main`.

## Limites

- Sempre: rodar `npm test` em `web/`, `go test ./...` em `api/` e revisar o diff antes de dar algo como pronto.
- Pergunte antes: adicionar dependência, mudar o fluxo de spec, criar ADR.
- Nunca: commitar direto na `main`, commitar `.env` ou credenciais, fazer push sem pedido, apagar specs ou decisões, rodar `terraform apply` ou mudar a AWS na mão sem pedido.

## Quando precisar

- Nova funcionalidade: fluxo em `README.md` ("Como trabalho"); specs e tickets conforme `docs/agents/issue-tracker.md`.
- Status de ticket: `docs/agents/triage-labels.md`.
- Vocabulário e decisões difíceis: `docs/agents/domain.md`, `GLOSSARY.md`, `docs/adr/`.
- Testes de página ou do app inteiro: helpers em `web/test/`.
