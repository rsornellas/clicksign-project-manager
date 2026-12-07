# API de Projetos

Status: ready-for-agent
Base: `ARQUITETURA.md`, `docs/DECISOES.md` (`API-*`, `OPS-*`), ADRs 0002 e 0003

## Problem Statement

O front está completo, mas os Projetos existem só na memória do navegador. Num F5, tudo some: Projetos, Favoritos e Capas. A edição de um Projeto volta para a listagem em todo recarregamento, porque o id não existe mais. O teste exige que os dados sejam salvos por meio de uma API, e quem avalia precisa de uma URL funcionando, que continue de pé por semanas.

## Solution

Uma API REST em Go, no AWS Lambda, guarda os Projetos num Postgres (Neon) e as Capas no S3. O front troca as actions do store de Projetos por chamadas à API e nada mais na interface muda. A listagem passa a ser paginada por cursor, com scroll infinito. A Capa vai do navegador direto ao S3, com um endereço assinado pela API. A infra fica em Terraform, e cada push na `main` testa, migra o banco, publica a versão nova e confere se ela responde.

## User Stories

Listagem
1. Como usuário, quero ver os meus Projetos depois de recarregar a página, para não perder o que cadastrei.
2. Como usuário, quero ver a listagem vazia, como no Figma, quando não houver nenhum Projeto salvo.
3. Como usuário, quero que o contador do título mostre o total de Projetos salvos, mesmo com o Filtro de Favoritos ligado.
4. Como usuário, quero a listagem em ordem alfabética por padrão, sem diferenciar maiúsculas nem acentos, para achar um Projeto pelo nome.
5. Como usuário, quero ordenar pelos iniciados mais recentemente.
6. Como usuário, quero ordenar pelos próximos da finalização, com os encerrados no fim, do encerrado mais recentemente para o mais antigo.
7. Como usuário, quero que empates na ordenação sigam sempre a mesma ordem (nome, depois ordem de criação), para a lista não mudar de lugar sozinha.
8. Como usuário, quero ligar o Filtro de Favoritos e ver só os Favoritos, mantendo a Ordenação escolhida.
9. Como usuário, quero que mais Projetos carreguem sozinhos quando eu chego ao fim da grade, sem botão de paginação, já que o Figma não desenha paginação.
10. Como usuário, quero que um Projeto criado ou removido enquanto eu rolo não faça outro Projeto pular nem repetir na grade.
11. Como usuário, quero que trocar a Ordenação ou o Filtro de Favoritos recomece a listagem do início.

Busca
12. Como usuário, quero buscar Projetos pelo nome a partir de 3 caracteres e ver o resultado em ordem alfabética.
13. Como usuário, quero que a Busca ignore maiúsculas e acentos.
14. Como usuário, quero que o resultado da Busca também carregue mais itens ao rolar.
15. Como usuário, quero continuar vendo o trecho buscado em destaque e o histórico das 5 últimas buscas, como hoje.

Criar e editar
16. Como usuário, quero criar um Projeto e vê-lo na listagem depois de salvar, também depois de recarregar.
17. Como usuário, quero editar um Projeto e ver as mudanças salvas.
18. Como usuário, quero abrir a edição pelo endereço da página, até depois de um F5, sem ser mandado de volta para a listagem.
19. Como usuário, quero ser levado à listagem quando abrir a edição de um Projeto que não existe.
20. Como usuário, quero que a API recuse dados inválidos (nome sem duas palavras, cliente vazio, data final antes da inicial) e que o erro apareça embaixo do campo certo, como os erros do formulário.
21. Como usuário, quero continuar vendo os erros na hora, enquanto preencho, sem esperar a API.
22. Como usuário, quero um aviso quando salvar falhar por um motivo que não é meu (API fora do ar), para tentar de novo sem perder o que preenchi.

Capa
23. Como usuário, quero escolher uma Capa .jpg ou .png de até 5 MB e vê-la no card depois de salvar.
24. Como usuário, quero criar um Projeto sem Capa e ver a Capa padrão.
25. Como usuário, quero trocar ou remover a Capa na edição.
26. Como usuário, quero que um arquivo que não é imagem de verdade seja recusado, mesmo que tenha nome de .png.
27. Como usuário, quero que um arquivo maior que 5 MB seja recusado.
28. Como usuário, não quero ver Capa quebrada se algo falhar no meio do envio.

Favoritar e remover
29. Como usuário, quero favoritar e desfavoritar um Projeto e manter a escolha depois de recarregar.
30. Como usuário, quero que desfavoritar com o filtro ligado tire o card da grade, como hoje.
31. Como usuário, quero remover um Projeto pelo modal de confirmação e não vê-lo mais, nem depois de recarregar.
32. Como usuário, quero que a Capa de um Projeto removido deixe de existir.

Operação
33. Como avaliador, quero abrir a URL do projeto e ver a API respondendo rápido, sem esperar um servidor acordar por um minuto.
34. Como avaliador, quero ler no repositório como a infra é criada (Terraform) e como o deploy acontece (GitHub Actions).
35. Como desenvolvedor, quero que um push na `main` rode os testes, aplique as migrations, publique a versão nova e confira o `/health`, voltando para a versão anterior se o `/health` falhar.
36. Como desenvolvedor, quero que uma migration que falha impeça a versão nova de subir.
37. Como desenvolvedor, quero que a API se recuse a ligar quando faltar configuração obrigatória, dizendo qual.
38. Como desenvolvedor, quero achar a história inteira de uma request pelos logs, a partir do `X-Request-Id`.
39. Como desenvolvedor, quero que o pipeline entre na AWS sem chave guardada, e que um PR só consiga ler a AWS.
40. Como desenvolvedor, quero rodar a API e o banco na minha máquina com os mesmos comandos de teste do CI.
41. Como desenvolvedor, quero que só o front configurado consiga chamar a API pelo navegador.

## Implementation Decisions

O porquê de cada item está em `docs/DECISOES.md`, pelo id.

Módulos da API
- Porta de entrada: lê a configuração, monta as peças, sobe o servidor `net/http`. O mesmo binário roda local e no Lambda, atrás do Lambda Web Adapter (`OPS-15`, `OPS-16`).
- `project`: handler, service e store do Projeto. Toda request passa pelas três camadas. O SQL fica só no store, gerado pelo sqlc, e o service depende de uma interface do store (`API-13`, `API-18`, `API-19`).
- `storage`: assina endereços de upload, confere e move arquivos e apaga Capas no S3. O service depende de uma interface (`API-15`).
- `apierror`: formato de erro e status HTTP (`API-25`, `API-26`).
- Migrations com golang-migrate, que o sqlc também lê como schema (`API-22`). As migrations usam a conexão direta e a API usa a do pooler (`OPS-44`).

Contrato HTTP (JSON, datas em `YYYY-MM-DD`)
- Projeto: `{ id, name, client, start_date, end_date, favorite, cover_url }`. `cover_url` é `null` sem Capa.
- `GET /projects?sort=alphabetical|recent|ending&favorite=true&q=<termo>&cursor=<opaco>` → `{ data: [Projeto], meta: { total, next_cursor } }`. Página de 20 itens. `total` conta todos os Projetos, ignorando filtro e Busca. `next_cursor` é `null` na última página. Com `q`, a ordem é sempre alfabética e `sort` e `favorite` são ignorados. `q` vazio ou só com espaços é o mesmo que sem `q`; de 1 a 2 caracteres (runes, depois do `trim`) dá 422 `too_short` (`API-01` a `API-12`, `API-63` a `API-70`).
- `GET /projects/:id` → Projeto ou 404.
- `POST /projects` → 201 com o Projeto, ou 422.
- `PATCH /projects/:id` → 200 com o Projeto, 404 ou 422. Aceita qualquer subconjunto de `name`, `client`, `start_date`, `end_date`, `favorite` e `cover_key`. Favoritar usa esta mesma rota (`API-28`). O service junta o pedido com o Projeto atual e valida o resultado inteiro.
- `DELETE /projects/:id` → 204 ou 404. A Remoção apaga de vez (`API-29`).
- `POST /uploads` → `{ key, url, fields }`: um POST pré-assinado com validade curta, que já limita o arquivo a 5 MB e o tipo a PNG ou JPEG (`API-31`, `API-35`).
- `GET /health` → 200 se o banco responder em até 2 segundos, senão 503 (`OPS-23`).
- Erros: 400 para corpo ilegível, 404, 422 com `{ errors: [{ field, code, message }] }` e 500 sem detalhe interno (`API-25`, `API-26`). Códigos de 422: `required`, `two_words`, `invalid_date`, `before_start`, `too_short` (termo da Busca), `invalid_cursor`, `invalid_sort`, `cover_not_found`, `cover_too_large`, `cover_invalid_type`, `cover_in_use`.

Banco
- Tabela de Projetos com `name_key` (nome sem acento e em minúsculas, calculado na aplicação e indexado), `favorite`, `cover_key` com `UNIQUE` e `CHECK (end_date >= start_date)` (`API-05`, `API-27`, `API-34`).
- Uma query por Ordenação, cada uma com a própria chave de cursor: alfabética `(name_key, id)`, recentes `(start_date desc, name_key, id)`, finalização `(grupo, data calculada, name_key, id)`. O filtro de Favoritos é opcional na mesma query (`API-06`, `API-20`).
- A Busca tem query própria: `strpos(name_key, termo normalizado) > 0`, com a chave alfabética `(name_key, id)` e sem índice (`API-65`, `API-66`, `API-69`).
- O cursor é base64 de um JSON com as chaves do último item, a Ordenação e o termo da Busca. Cursor que não decodifica, ou de outra Ordenação ou de outro termo, dá 422 (`API-03`, `API-59`, `API-68`).
- "Hoje", para decidir se um Projeto está encerrado, é a data em UTC. Projeto com data final igual a hoje não está encerrado.

Capa
- O fluxo tem três passos: `POST /uploads`, o navegador manda o arquivo direto ao S3, e depois `POST` ou `PATCH` do Projeto com `cover_key` (`API-32`).
- A API só aceita chaves no formato `uploads/<uuid>` que ela mesma gerou. Antes de gravar o Projeto, ela confere se o arquivo existe e o tamanho, lê os primeiros bytes para checar a assinatura PNG ou JPEG, move de `uploads/` para `covers/` e só então grava o Projeto (`API-34`, `API-36`).
- `cover_key: null` no PATCH remove a Capa. Trocar ou remover a Capa, e remover o Projeto, apaga a Capa antiga do S3 depois do banco gravar.
- O bucket é privado. O `cover_url` é um GET pré-assinado com validade de 1 hora, gerado a cada resposta (`API-40`).
- Uma regra de lifecycle apaga o que ficar em `uploads/` por mais de 1 dia (`API-36`).

Front
- As actions do store de Projetos passam a chamar a API. Páginas e componentes continuam falando só com o store (`FRT-08`).
- O endereço da API vem da configuração pública do Nuxt, por variável de ambiente.
- A listagem e o resultado da Busca guardam os itens carregados e o `next_cursor`. Um sentinela no fim da grade (IntersectionObserver) pede a próxima página. Trocar a Ordenação, o Filtro de Favoritos ou o termo recomeça do zero. Voltar da edição não restaura a rolagem (`FRT-44`).
- O contador vem de `meta.total`.
- O resultado da Busca tem estado próprio no store, separado da listagem. Favoritar atualiza o Projeto nas duas listas e, se a listagem não tem o Projeto carregado, marca a listagem como desatualizada; remover tira das duas (`FRT-117` a `FRT-122`).
- O Zod continua validando no navegador. Um 422 da API coloca o `message` de cada erro no campo do `field`. Um erro sem campo, ou de rede, aparece num aviso perto do botão, no mesmo estilo dos erros de campo, já que o Figma não desenha esse estado.
- Criar e editar com Capa: primeiro o upload, depois salvar o Projeto com a `cover_key`. A prévia local continua como hoje.
- Edição com id inexistente (404) volta para a listagem, como hoje.

Operação
- Terraform em `us-east-1` para Lambda, Function URL, alias `live`, bucket das Capas com lifecycle e CORS, roles do Lambda e as duas roles OIDC. O estado fica num bucket criado por uma planta de bootstrap separada (`OPS-19`, `OPS-37`, `OPS-39`, `OPS-42`).
- O pipeline, e não o Terraform, publica o código: compila, sobe, publica a versão, vira o alias, chama o `/health` e volta o alias se falhar (`OPS-24`, `OPS-36`).
- O pipeline roda as migrations antes de publicar o código. Uma migration que falha interrompe o deploy (`API-23`).
- Configuração por variáveis de ambiente, com fail fast: `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (só nas migrations), `S3_BUCKET`, `FRONT_URL` e, localmente, `S3_ENDPOINT`. `PORT` e `LOG_LEVEL` têm valor padrão (`OPS-10`, `OPS-11`).
- O CORS libera só o `FRONT_URL` (`OPS-12`).
- Logs em JSON com o `slog`, com request id em toda linha e no `X-Request-Id` (`OPS-22`).
- Localmente, um docker-compose sobe Postgres e um S3 local, o SeaweedFS (`OPS-14`, `OPS-47`).

## Testing Decisions

- Um bom teste olha só o comportamento externo: a resposta HTTP na API e o que aparece na tela no front. Ele não conhece SQL, structs internas nem a implementação do store.
- **Costura principal da API: HTTP contra Postgres real.** O teste sobe o roteador, faz requests HTTP de verdade e confere status e JSON, com o banco migrado e limpo a cada teste. O `storage` é falso. Cobre o CRUD, a validação 422, as três Ordenações com desempate, o Filtro de Favoritos, a Busca sem acento, a paginação (sem pular nem repetir quando um Projeto é criado ou removido entre páginas), o total, o `/health` e o fluxo da Capa com o `storage` falso (`OPS-02`, `OPS-06`).
- **Costura de falha: interfaces do service.** O store e o `storage` são falsos e falham quando mandados. Serve só para a compensação: o banco falha depois de mover a Capa, e a Capa é apagada (`OPS-03`).
- **Testes de unidade** só para funções puras com muitos casos: a normalização do nome e a ida e volta do cursor.
- **Front: a costura de hoje.** Página ou app montado pela rota, com o store Pinia real. A API é simulada na fronteira HTTP. Os testes atuais de listagem, Ordenação, Favoritos, Busca, criação, edição e Remoção continuam valendo e passam a montar o estado pela API simulada. Testes novos cobrem o scroll infinito, o 422 no campo certo e o aviso de erro de rede. Base: os helpers em `web/test/` e os testes `*.nuxt.test.ts` existentes (`OPS-09`).
- **Deploy:** o teste de fumaça no `/health` depois de cada publicação, com rollback se falhar.
- Os testes da API rodam com o mesmo `go test ./...` na máquina e no CI, com Postgres no docker-compose localmente e como serviço no CI (`OPS-05`).

## Out of Scope

- Autenticação e autorização (`OPS-13`).
- Testes end-to-end com Cypress. O teste de fumaça cobre o esqueleto no ar.
- Restaurar a posição da rolagem ao voltar da edição.
- UI otimista (`API-37`).
- Métricas, traces, alarmes, ambiente de dev e deploy canário (`OPS-25`, `OPS-26`, `OPS-27`).
- Conferência assíncrona de arquivos com fila e worker.
- Limpar Capas órfãs em `covers/`, quando o S3 falha ao apagar a Capa antiga depois do banco gravar. Isso fica só no log.
- Domínio próprio e CDN para as Capas.

## Further Notes

- Ordem recomendada dos tickets: primeiro um walking skeleton (o `/health` respondendo 200 no Lambda depois de um push na `main`, com Terraform, OIDC e pipeline), depois o CRUD sem Capa, a listagem com cursor, a Busca, a Capa e, por fim, a troca do store no front. Assim os problemas de infra aparecem no primeiro dia.
- Se o prazo apertar, sai primeiro: o scroll infinito (carrega só a primeira página), a conferência dos primeiros bytes da Capa e o rollback automático (vira manual).
- Decisões novas desta spec, a registrar no `docs/DECISOES.md`: página de 20 itens; "hoje" em UTC; Capa servida por GET pré-assinado com o bucket privado; aviso perto do botão para erro sem campo. Com o Cypress fora, o `OPS-01` muda.
- O projeto do Neon já existe (`clicksign-project-manager`, `us-east-1`), e as variáveis estão em `api/.env.local`, fora do git.
