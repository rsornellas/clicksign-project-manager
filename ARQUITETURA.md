# Arquitetura

Visão geral do Gestor de Projetos, o teste técnico da Clicksign: o que existe, por que é assim e onde está a prova de cada requisito. O porquê completo de cada decisão está em [`docs/DECISOES.md`](./docs/DECISOES.md). Os ids entre crases (`API-02`) apontam para a linha de lá.

## Estado atual (2026-12-08)

- **No ar:** front em https://clicksign-project-manager-six.vercel.app e API em `https://fhu6cjbjehxjw3nxiexdvrpjzi0efktm.lambda-url.us-east-1.on.aws`. Criar um Projeto, recarregar e ver o Projeto na listagem funciona na URL pública, e também criar, trocar e tirar a Capa e remover um Projeto com Capa, com a Capa que sai apagada do S3. Um 5xx da API ou o `/health` fora do ar a cada 30 minutos avisam por e-mail, e os erros do front chegam ao PostHog (`OPS-66` a `OPS-73`).
- **Front (`web/`): completo, na Vercel.** Todas as telas e todos os requisitos, inclusive os opcionais. Listar, buscar, criar, editar, favoritar e remover já passam pela API (`FRT-08`, `FRT-100`).
- **API (`api/`): cria, lista, busca por nome e por id, edita e remove Projetos, e recebe, troca e tira a Capa.** O binário Go roda no AWS Lambda e na máquina com docker-compose. Liga com fail fast na configuração, responde `/health` consultando o Postgres, loga em JSON com request id e libera CORS só para o front. A infra está em Terraform (`infra/`), e um push na `main` testa, aplica a infra, publica uma versão, vira o alias e volta o alias se o `/health` falhar. Todos os tickets da API estão no ar ([tickets](./docs/specs/api/issues/)).

## Visão geral

<img src="docs/architecture/v1.png" alt="Mapa da arquitetura">

```
Navegador
 ├─ Nuxt 4 SPA (Vercel) ── HTTPS ──> Lambda Function URL ──> Go net/http (Lambda Web Adapter)
 │                                     handler → service → store (sqlc) ──> Postgres (Neon, pooler)
 │                                                 └─> storage ──> S3 (assina URL, confere a Capa)
 └─ POST da Capa direto no S3, com URL pré-assinada (uploads/ → covers/)

GitHub Actions: testes → migrations → deploy → /health (fumaça) → rollback do alias se falhar
Infra (Lambda, URL, S3, IAM) em Terraform, estado num bucket S3 com lock
```

## Fluxos

<img src="docs/architecture/flows/1-capa.png" width="760" alt="Fluxo 1: criar Projeto com Capa">

<img src="docs/architecture/flows/2-deploy.png" width="760" alt="Fluxo 2: deploy">

<img src="docs/architecture/flows/3-observabilidade.png" width="760" alt="Fluxo 3: observabilidade, do vigia e dos alarmes ao e-mail, e dos erros do navegador ao PostHog">

Os diagramas saem de scripts em Python (`docs/architecture/draw.py`, `draw_flows.py` e `docs/assets/build.py`). O `docs/architecture/render.sh` gera os PNGs com o Chrome headless. Para mudar um diagrama, mude o script e rode o `render.sh`.

## Decisões estruturais

Stack

- Nuxt 4 como SPA estática: a vaga pede Vue/Nuxt e não há SEO (`STK-01`, [ADR 0001](./docs/adr/0001-stack.md)).
- API em Go no lugar de Rails: o fluxo fica explícito e dá para defender linha a linha. Também é a stack dos serviços novos da empresa (`STK-02`, [ADR 0002](./docs/adr/0002-backend-go.md)).

Processo

- Spec-driven: grill → spec → tickets → TDD → revisão. Specs versionadas em `docs/specs/` (`PRC-01`, `PRC-03`).
- A estrutura e as decisões pelos trade-offs são minhas; a implementação usa o Claude Code dentro do fluxo spec-driven (`PRC-05`).

API

- Listagem paginada por cursor, não por offset: criar ou remover no meio da rolagem não pula nem repete itens. Filtro, busca e ordenação ficam no servidor só porque há paginação (`API-01`, `API-02`).
- Cursor opaco e resposta `{ data, meta: { total, next_cursor } }` (`API-03`, `API-04`).
- O cursor carrega a Ordenação que o gerou, e o "hoje" vem de um relógio injetado em UTC (`API-59`, `API-60`).
- A Busca tem query própria, casa o nome normalizado como texto literal e o cursor carrega o termo que o gerou (`API-65`, `API-68`, `API-69`).
- Ordem alfabética por `name_key` normalizado, a mesma regra do front. "Próximos da finalização" usa uma chave calculada para caber num cursor só (`API-05`, `API-06`).
- Toda request passa por handler → service → store. O SQL fica só no store, e o service depende de uma interface (`API-13`, `API-18`).
- Rotas no `net/http` puro, com middlewares próprios para request id, log e CORS. Driver `pgx/v5` (`API-42`, `API-43`).
- Pacotes por assunto (`internal/project`) e pacotes de apoio com nome do que fazem (`internal/storage`, `internal/apierror`). Sem `utils/` (`API-14`, `API-15`, `API-16`).
- SQL explícito com sqlc, sem ORM. Migrations com golang-migrate, compatíveis com a versão anterior (expand/contract) (`API-19`, `API-22`, `API-24`).
- `name_key` com `COLLATE "C"`, para o cursor ordenar igual no compose, no CI e no Neon (`API-45`). Código do sqlc commitado e conferido no CI (`OPS-59`). Os testes migram o banco com o golang-migrate como biblioteca (`OPS-58`).
- Erros: 400/404/422/500. O 422 traz `{ field, code, message }` (`API-25`, `API-26`). Validação em três portas: handler, service e constraint (`API-27`).
- `PATCH` no formato JSON Merge Patch: campo ausente não muda, `null` apaga. Confere só os campos enviados e grava sem trava, ficando a última gravação; a coluna `updated_at` deixa pronto o lock otimista (`API-52`, `API-53`, `API-54`, `API-56`).
- Capa por URL pré-assinada, porque o Lambda limita a request a 6 MB. A API só aceita chaves que ela gerou e confere existência, tamanho e assinatura do arquivo. O front pede o endereço em `POST /uploads`, e o bucket privado, com CORS e lifecycle, vem do Terraform. O lifecycle limpa as imagens abandonadas (`API-31`, `API-34`, `API-36`, `API-74`, `OPS-62`). Trocar ou tirar a Capa, e remover o Projeto, apaga a Capa antiga do S3 depois do banco gravar; se o S3 falhar, fica só no log (`API-83` a `API-87`).

Operação

- AWS Lambda + Neon + S3, com infra em código no Terraform, a ferramenta que a Clicksign usa. O Render grátis dorme e o Postgres dele expira em 30 dias (`OPS-15`, `OPS-17`, `OPS-19`, [ADR 0003](./docs/adr/0003-api-no-lambda.md)).
- Pipeline: testes → migrations → deploy → teste de fumaça → rollback por alias (`OPS-18`, `API-23`, `OPS-24`).
- O Terraform cuida da infra e o pipeline publica o código. Assim o rollback é só virar o alias (`OPS-36`). O estado do Terraform fica num bucket S3 com trava (`OPS-37`).
- A senha do banco vai de um secret do GitHub para a variável de ambiente do Lambda pelo pipeline, sem passar pelo estado do Terraform (`OPS-49`).
- Lambda em zip, arm64, com o Web Adapter como layer. Teto de 50 cópias (a cota da conta) e alarme de custo em US$ 1. CORS só na API, não na Function URL (`OPS-50`, `OPS-51`, `OPS-53`).
- A role de escrita do pipeline é admin, porque o `apply` cria roles; quem a segura é o OIDC, que só a entrega para a `main` (`OPS-56`).
- O pipeline entra na AWS por OIDC, sem chave guardada, com uma role de leitura para PRs e uma de escrita só para a `main` (`OPS-38`, `OPS-39`).
- Configuração por variáveis de ambiente, com fail fast se faltar alguma obrigatória (`OPS-10`, `OPS-11`).
- CORS só para o front (`OPS-12`). Logs JSON com request id (`OPS-22`). `/health` consulta o banco (`OPS-23`).
- Alarmes por e-mail (SNS): um 5xx da API em 5 minutos, e um vigia que chama o `/health` a cada 30 minutos mesmo sem usuário. Erros do front e falhas de API vão para o PostHog com o `X-Request-Id`, sem dado pessoal (`OPS-66` a `OPS-73`).
- Testes de integração da API contra um Postgres de verdade, porque o risco está no SQL. Dublês só para funções puras e falhas (`OPS-02`, `OPS-03`).

Front

- O Figma vale sobre qualquer decisão. Onde ele não desenha, reaproveito um padrão dele (`FRT-05`).
- Testes no nível mais alto: página montada pela rota, com o store real (`OPS-09`).
- A listagem e o resultado da Busca são duas instâncias do mesmo paginador por cursor no store, com estado separado. Favoritar e remover atualizam as duas (`FRT-117`, `FRT-119`, `FRT-122`).

## Requisitos do teste → prova

A lista vem do enunciado do teste, que não está neste repositório.

| Requisito                                                                            | Status       | Spec                                                                 | Código principal                                                                                 | Teste                                                                                                        |
| ------------------------------------------------------------------------------------ | ------------ | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Listagem inicial vazia, conforme o design                                            | implementada | [listagem](./docs/specs/listagem/spec.md)                            | `web/app/pages/index.vue`, `web/app/components/EmptyProjects.vue`                                | `web/app/app.nuxt.test.ts`                                                                                   |
| Título da página e total de projetos                                                 | implementada | [listagem](./docs/specs/listagem/spec.md)                            | `web/app/components/ProjectsToolbar.vue`                                                         | `web/app/app.nuxt.test.ts`                                                                                   |
| Filtro de favoritos                                                                  | implementada | [favoritos](./docs/specs/favoritos/spec.md)                          | `web/app/components/ToggleSwitch.vue`, `web/app/stores/projects.ts`                              | `web/app/app.nuxt.test.ts`, `web/app/stores/projects.nuxt.test.ts`                                           |
| Ordenação: alfabética (padrão), iniciados mais recentemente, próximos da finalização | implementada | [ordenacao](./docs/specs/ordenacao/spec.md)                          | `web/app/components/SortSelect.vue`, `web/app/stores/projects.ts`                                | `web/app/app.nuxt.test.ts`, `web/app/stores/projects.nuxt.test.ts`                                           |
| Página de edição                                                                     | implementada | [editar-projeto](./docs/specs/editar-projeto/spec.md)                | `web/app/pages/projects/[id]/edit.vue`, `web/app/components/ProjectForm.vue`                     | `web/app/pages/projects/[id]/edit.nuxt.test.ts`                                                              |
| Página de criação                                                                    | implementada | [novo-projeto](./docs/specs/novo-projeto/spec.md)                    | `web/app/pages/projects/new.vue`, `web/app/schemas/project.ts`                                   | `web/app/pages/projects/new.nuxt.test.ts`, `web/app/schemas/project.test.ts`                                 |
| Modal de confirmação de remoção                                                      | implementada | [remover-projeto](./docs/specs/remover-projeto/spec.md)              | `web/app/components/RemoveProjectModal.vue`                                                      | `web/app/app.nuxt.test.ts`                                                                                   |
| Favoritar e desfavoritar                                                             | implementada | [favoritos](./docs/specs/favoritos/spec.md)                          | `web/app/components/ProjectCard.vue`                                                             | `web/app/app.nuxt.test.ts`                                                                                   |
| Busca a partir de 3 caracteres                                                       | implementada | [busca](./docs/specs/busca/spec.md)                                  | `web/app/components/AppTopbar.vue`, `web/app/pages/busca.vue`, `api/internal/project/service.go` | `web/app/components/AppTopbar.nuxt.test.ts`, `web/app/app.nuxt.test.ts`, `api/internal/project/http_test.go` |
| (Opcional) Histórico das 5 últimas buscas                                            | implementada | [busca](./docs/specs/busca/spec.md)                                  | `web/app/composables/useSearchHistory.ts`                                                        | `web/app/components/AppTopbar.nuxt.test.ts`                                                                  |
| (Opcional) Destaque do termo no resultado                                            | implementada | [busca](./docs/specs/busca/spec.md)                                  | `web/app/utils/highlight.ts`                                                                     | `web/app/utils/highlight.test.ts`                                                                            |
| Dados salvos por uma API                                                             | implementada | [api](./docs/specs/api/spec.md), tickets em `docs/specs/api/issues/` | `api/internal/project/`, `web/app/stores/projects.ts`                                            | `api/internal/project/http_test.go`, `api/internal/project/cover_http_test.go`                               |

| Critério de avaliação               | Onde ver                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Fidelidade ao design                | `FRT-*` em [`docs/DECISOES.md`](./docs/DECISOES.md): cada divergência do Figma está registrada com o motivo        |
| Seguir corretamente as instruções   | a tabela acima e as [specs](./docs/specs/)                                                                         |
| Organização e clareza de código     | `web/app/` (páginas, componentes, store, schemas), `API-13` a `API-18` para a API                                  |
| Habilidade com frameworks JS/TS     | Nuxt 4, Pinia, Zod e Tailwind (`STK-*`), testes com Vitest (`OPS-07` a `OPS-09`)                                   |
| Habilidade na construção de uma API | seção API acima, `API-*` e [ADR 0002](./docs/adr/0002-backend-go.md)                                               |
| Documentação das decisões técnicas  | este arquivo, [`docs/DECISOES.md`](./docs/DECISOES.md), [`docs/adr/`](./docs/adr/), [`docs/specs/`](./docs/specs/) |
| Aderência às stacks da vaga         | Vue/Nuxt, TypeScript, Go, PostgreSQL, API REST, Vitest, Git com PR, AWS (`STK-*`, `OPS-15`)                        |

## Riscos conhecidos e fora de escopo

- Sem autenticação: qualquer um com o endereço altera os dados (`OPS-13`).
- Duas edições do mesmo Projeto ao mesmo tempo ficam com a última, e um campo com nome errado no `PATCH` é ignorado sem erro (`API-52`, `API-57`).
- Sem proteção de branch no plano Free, quem tem acesso ao repositório consegue usar a role de escrita com um push direto na `main` (`OPS-41`).
- A senha do banco fica no estado do Terraform, e a role de leitura dos PRs consegue lê-la. A saída é o SSM com chave KMS própria e a troca da senha (`OPS-79`, `OPS-80`).
- Outros riscos de segurança de baixo impacto estão registrados em `OPS-81` a `OPS-85`, `API-90` e `API-91`.
- O teste de fumaça roda depois de o alias mudar, então por alguns segundos os usuários podem ver uma versão quebrada (`OPS-24`, `OPS-27`).
- Métricas, traces, ambiente de dev e deploy canário ficam como evolução (`OPS-22`, `OPS-25`).
- Conta AWS nova tem plano grátis de até 6 meses ([ADR 0003](./docs/adr/0003-api-no-lambda.md)).
- Se o prazo apertar, sai primeiro, nesta ordem: o scroll infinito (`FRT-44`), a conferência dos primeiros bytes da Capa (`API-34`) e o rollback automático, que vira manual (`OPS-24`).

## Onde ler mais

1. [`README.md`](./README.md): como o projeto é feito e como rodar.
2. Este arquivo.
3. [`docs/DECISOES.md`](./docs/DECISOES.md): todas as decisões, com id e status.
4. [`docs/specs/`](./docs/specs/): escopo e critérios de aceite de cada funcionalidade.
5. [`docs/adr/`](./docs/adr/): as decisões difíceis de reverter.
6. [`docs/OPERACAO.md`](./docs/OPERACAO.md): infra, deploy e o que fazer com cada alarme.
7. [`docs/DESENVOLVIMENTO.md`](./docs/DESENVOLVIMENTO.md): rodar local, `.env`, migrations e quality gate.
8. [`GLOSSARY.md`](./GLOSSARY.md): vocabulário do domínio.
