# 03: Criar e listar Projetos pela API

**What to build:** o usuário cria um Projeto sem Capa, dá F5 e o Projeto continua na listagem, em ordem alfabética e com o total certo no título. Dado inválido volta com o erro embaixo do campo certo, e uma falha de rede mostra um aviso sem perder o formulário.

**Blocked by:** 01.

**Status:** ready-for-agent

- [x] Migration cria a tabela de Projetos com `name_key`, `favorite`, `cover_key UNIQUE` e `CHECK (end_date >= start_date)` (`API-05`, `API-27`).
- [x] Teste HTTP: `POST /projects` responde 201 com o Projeto no formato do contrato.
- [x] Teste HTTP: 400 para corpo ilegível e 422 com `{ field, code, message }` para nome sem duas palavras, cliente vazio, data inválida e data final antes da inicial (`API-25`, `API-26`).
- [x] Teste HTTP: `GET /projects` devolve a primeira página em ordem alfabética, sem diferenciar acento e maiúsculas, com `meta.total` e `next_cursor` (`API-04`, `API-38`).
- [x] Teste de unidade da normalização do nome.
- [x] Teste HTTP: o `next_cursor` da Ordenação alfabética leva à página seguinte, e um cursor inválido dá 422 `invalid_cursor`. Teste de unidade da ida e volta do cursor (`API-03`). Veio do ticket 07.
- [x] Front: o endereço da API vem da configuração pública do Nuxt.
- [x] Front: o store cria e lista pela API. Os testes do front montam o estado pela API simulada na fronteira HTTP, e os testes atuais continuam verdes.
- [x] Front: um 422 coloca a mensagem no campo do `field`. Erro de rede ou 500 mostra o aviso perto do botão e mantém o formulário (`API-41`).
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
