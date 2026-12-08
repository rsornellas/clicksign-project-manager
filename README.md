# Gerenciador de Projetos

Teste técnico para a vaga de Desenvolvedor(a) Fullstack na Clicksign.

[Demo](https://clicksign-project-manager-six.vercel.app) · [Arquitetura](./ARQUITETURA.md) · [Decisões](./docs/DECISOES.md) · [Specs](./docs/specs) · [Operação](./docs/OPERACAO.md) · [Desenvolvimento](./docs/DESENVOLVIMENTO.md)

<img src="docs/architecture/v1.png" width="720" alt="Arquitetura: navegador, API Go no Lambda com handler, service, store e storage, S3 das Capas, Postgres no Neon, deploy pelo GitHub Actions com OIDC, infra em Terraform, e a observabilidade: vigia agendado, alarmes do CloudWatch com e-mail pelo SNS e erros do front no PostHog">

No ar: front em https://clicksign-project-manager-six.vercel.app e API em `https://fhu6cjbjehxjw3nxiexdvrpjzi0efktm.lambda-url.us-east-1.on.aws`.

## Arquitetura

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

- **Paginação por cursor**: criar ou remover um Projeto durante a rolagem não pula nem repete item (`API-02`).
- **Capa direto no S3** por URL pré-assinada, fora do limite de 6 MB do Lambda. A API confere tamanho e assinatura PNG/JPEG (`API-31`, `API-34`).
- **Capa antiga apagada do S3** depois do banco gravar. Se o S3 falhar, o Projeto fica salvo e a falha vai para o log (`API-87`).
- **Deploy sem chave guardada**: OIDC na AWS, versão imutável do Lambda e rollback sozinho se o `/health` falhar (`OPS-38`, `OPS-24`).
- **Decisões rastreáveis**: cada uma tem id e status em [`docs/DECISOES.md`](./docs/DECISOES.md), citado nas specs, nos PRs e no `ARQUITETURA.md`.

Fluxos passo a passo e o porquê de cada decisão: [`ARQUITETURA.md`](./ARQUITETURA.md).

## Rodando local

Pré-requisitos: Go, Node 22 e Docker.

```bash
docker compose -f api/compose.yaml up -d --wait   # Postgres e S3 local
(cd api && go test ./...)                         # testes da API
(cd web && npm install && npm test)               # testes do front
```

Para subir a API e o front (`.env`, migrations e quality gate): [`docs/DESENVOLVIMENTO.md`](./docs/DESENVOLVIMENTO.md).

## Como trabalho

Feito com IA (Claude Code), em spec-driven development. A IA escreve o código; eu defino a estrutura, decido cada trade-off e reviso.

1. **Entrevista**: fecha escopo e vocabulário.
2. **Spec**: `docs/specs/<funcionalidade>/spec.md`.
3. **Tickets**: fatias verticais em `docs/specs/<funcionalidade>/issues/`.
4. **TDD**, ticket a ticket.
5. **Revisão** contra a spec e os padrões do repo.

Os limites da IA estão no [`CLAUDE.md`](./CLAUDE.md) e em `docs/agents/`.

## Documentação

1. [`ARQUITETURA.md`](./ARQUITETURA.md): visão geral, decisões estruturais e prova de cada requisito do teste.
2. [`docs/DECISOES.md`](./docs/DECISOES.md): todas as decisões, com id (`API-02`) e status.
3. [`docs/specs/`](./docs/specs): uma spec por funcionalidade.
4. [`docs/adr/`](./docs/adr): decisões difíceis de reverter.
5. [`docs/OPERACAO.md`](./docs/OPERACAO.md): infra, deploy e alarmes.
6. [`docs/DESENVOLVIMENTO.md`](./docs/DESENVOLVIMENTO.md): rodar local, `.env`, migrations e quality gate.
7. [`GLOSSARY.md`](./GLOSSARY.md): vocabulário do domínio.

Agentes de IA: ver [`AGENTS.md`](./AGENTS.md).
