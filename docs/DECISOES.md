# Decisões técnicas

Log completo das decisões, uma por linha, com o porquê. A visão geral está em [`ARQUITETURA.md`](../ARQUITETURA.md).

Cada linha tem um id estável (`API-07`), usado para citar a decisão em specs, PRs e no `ARQUITETURA.md`, e um status:

- `implementada`: está no código. Quando ajuda, o caminho vem no fim da linha.
- `parcial`: uma parte está no código e a outra ainda não.
- `decidida`: decidida, mas ainda não está no código. A API está nesse estado.
- `evolução`: o que eu faria com mais tempo. Fica fora do prazo do teste.
- `risco`: um problema conhecido e aceito.

## Stack

- `STK-01` · implementada — **Nuxt 4 sem SSR.** A vaga pede Vue e/ou Nuxt, e o Nuxt cobre os dois. Não tem SEO envolvido, então gerei como SPA estática. ([ADR 0001](./adr/0001-stack.md))
- `STK-02` · decidida — **API em Go.** Comecei com Rails, mas troquei antes de escrever a API. A IA escreve o código, então o que pesa é eu conseguir explicar cada parte, e em Go o fluxo fica todo escrito, sem convenção escondida. Também é para onde a empresa está levando os serviços novos. ([ADR 0002](./adr/0002-backend-go.md))
- `STK-03` · implementada — **Pinia** para o estado da listagem (filtros e ordenação). O termo da busca fica na URL. (`web/app/stores/projects.ts`)
- `STK-04` · implementada — **Tailwind v4.** Os tokens do Figma ficam todos no `@theme` do `main.css` e viram classes direto. (`web/app/assets/css/main.css`)
- `STK-05` · implementada — **Zod** no formulário. Um schema só valida e gera o tipo TypeScript. A validação de verdade continua na API. (`web/app/schemas/project.ts`)
- `STK-06` · implementada — **Fontes via `@nuxt/fonts`.** Servidas pelo próprio app, sem chamada ao Google no navegador. (`web/nuxt.config.ts`)

## Processo

- `PRC-01` · implementada — Spec-driven development: entrevista, spec, tickets, TDD e revisão (detalhes no README).
- `PRC-02` · implementada — A spec guarda escopo e critérios de aceite. Este arquivo continua sendo o log curto do porquê de cada decisão.
- `PRC-03` · implementada — As specs ficam em `docs/specs/`, versionadas, e não em `.scratch/`, para quem avalia o teste conseguir ler.
- `PRC-04` · implementada — O CLAUDE.md fica curto, só com regras que valem em toda tarefa. O resto fica nos docs que ele aponta, para não gastar contexto à toa.
- `PRC-05` · implementada — A IA escreve o código. Eu defino a estrutura, decido cada ponto discutindo os trade-offs e reviso o resultado.
- `PRC-06` · implementada — Ticket entregue é ticket com todos os critérios marcados. A linha `Status:` do ticket guarda o rótulo de triagem com que ele foi liberado e não muda depois. Quem marca a entrega da funcionalidade inteira é a spec, com `Status: implementada`.

## API

### Listagem, busca e paginação

- `API-01` · implementada — Busca, filtro e ordenação ficam no backend: `GET /projects?q=&favorite=&sort=&cursor=`. Isso só faz sentido porque a listagem é paginada. Sem paginação o front já teria tudo e filtraria o próprio array, sem request. (`api/internal/project/handler.go`)
- `API-02` · implementada — A paginação é por cursor, não por offset. Com offset, criar ou remover um Projeto enquanto o usuário rola faz um item pular ou repetir entre páginas. As três Ordenações paginam por cursor, e o teste percorre todas as páginas criando e removendo um Projeto no meio. (`api/internal/project/http_test.go`)
- `API-03` · implementada — O cursor é opaco para o front (base64 de um JSON com as chaves do último item). O front só devolve o que recebeu, então mudar a ordenação não quebra o cliente. (`api/internal/project/cursor.go`)
- `API-04` · implementada — A resposta é `{ data, meta: { total, next_cursor } }`. `next_cursor` vem nulo na última página. (`api/internal/project/handler.go`)
- `API-05` · implementada — A ordem alfabética usa uma coluna `name_key`, com o nome sem acento e em minúsculas, indexada. É a mesma regra do front e do highlight. A normalização fica na aplicação, sem a extensão `unaccent` no banco, e o termo da busca passa pela mesma função. (`api/internal/project/name.go`)
- `API-06` · implementada — Em "Próximos da finalização" os ativos vão em ordem crescente e os encerrados em decrescente, o que não cabe numa comparação de tupla. A query calcula o grupo (`end_date < hoje`) e a distância até hoje em dias, e tudo vira ordem crescente: `(grupo, distância, name_key, id)`. O cursor guarda as duas datas do último item, qualquer que seja a Ordenação, e o service recalcula grupo e distância com o hoje de cada request; o store só repassa os valores à query (`API-13`). (`api/internal/project/service.go`) (`api/internal/project/queries.sql`)
- `API-07` · decidida — Um Projeto que encerra à meia-noite enquanto o usuário rola muda de grupo no meio da paginação. Aceitei: é raro e o pior caso é ele aparecer de novo no fim.
- `API-08` · implementada — O resultado da busca usa o mesmo endpoint e o mesmo cursor, em ordem alfabética. (`api/internal/project/service.go`)
- `API-09` · implementada — A busca é só pelo nome, sem diferenciar maiúsculas, e começa com 3 caracteres. (`api/internal/project/service.go`)
- `API-10` · implementada — "Iniciados mais recentemente" ordena pela data de início, da mais nova para a mais antiga. (`api/internal/project/queries.sql`)
- `API-11` · implementada — "Próximos da finalização" ordena pela data final mais próxima; projetos já encerrados vão para o fim. (`api/internal/project/queries.sql`)
- `API-12` · implementada — O total no título conta todos os projetos, independente do filtro. (`api/internal/project/service.go`)
- `API-59` · implementada — O cursor guarda a Ordenação que o gerou. Um cursor de outra Ordenação dá 422 `invalid_cursor`: as chaves não servem para a outra query e o resultado pularia itens sem aviso. (`api/internal/project/cursor.go`)
- `API-60` · implementada — O "hoje" de "Próximos da finalização" vem de um relógio injetado no service, em UTC (`API-39`), e entra na query como parâmetro. Com o `current_date` do banco o teste dependeria do dia e do fuso do Postgres. (`api/internal/project/service.go`)
- `API-61` · implementada — "Próximos da finalização" não tem índice: o grupo e a distância dependem do dia, e índice não guarda expressão com o dia de hoje. Com poucos Projetos o Postgres lê a tabela toda e ordena. "Iniciados mais recentemente" ganha o índice `(start_date DESC, name_key, id)` (`API-48`). (`api/migrations/000003_add_projects_recent_index.up.sql`)
- `API-62` · implementada — Só `favorite=true` liga o filtro. Qualquer outro valor é ignorado, como o filtro desligado. O front só manda `true`. (`api/internal/project/handler.go`)
- `API-63` · implementada — `q` vazio ou só com espaços é o mesmo que não mandar `q`: volta a listagem normal. Só um termo de 1 ou 2 caracteres dá 422 `too_short`. É o que o front já faz com Enter no campo vazio (`FRT-13`). (`api/internal/project/service.go`)
- `API-64` · implementada — Os 3 caracteres da Busca contam runes depois do `trim`, não bytes: com bytes, "çã" passaria. O front conta code points do mesmo jeito (`FRT-121`), então "😀a" é curto nos dois lados. (`api/internal/project/service.go`)
- `API-65` · implementada — A Busca casa com `strpos(name_key, termo) > 0`, e o termo passa pela mesma normalização do nome (`API-05`). Com `LIKE`, `%` e `_` no termo viram curinga e precisariam de escape. O `strpos` compara o texto literal. (`api/internal/project/queries.sql`)
- `API-66` · implementada — A Busca não tem índice: "contém" não usa btree, e o índice de trigramas pede a extensão `pg_trgm`, que o banco evita como evitou a `unaccent` (`API-05`). Com poucos Projetos o Postgres lê a tabela toda (`API-61`). Se crescer, o caminho é `pg_trgm` com GIN. (`api/internal/project/queries.sql`)
- `API-67` · implementada — Com `q`, os parâmetros da listagem não valem: `sort` e `favorite` são ignorados, mesmo com valor inválido. A ordem é sempre alfabética (`API-08`). (`api/internal/project/service.go`)
- `API-68` · implementada — O cursor guarda o termo normalizado da Busca, além da Ordenação (`API-59`). Um cursor usado com outro termo, ou um cursor da listagem usado na Busca (e o contrário), dá 422 `invalid_cursor`: as chaves serviriam, mas a página começaria no meio e pularia itens sem aviso. (`api/internal/project/cursor.go`)
- `API-69` · implementada — A Busca tem uma query própria no sqlc, com a mesma chave `(name_key, id)` da alfabética. Um filtro opcional dentro da query alfabética daria dois modos a uma query só, e o `API-20` já segue uma query por consulta. (`api/internal/project/queries.sql`)
- `API-70` · implementada — `q` não tem tamanho máximo. Um termo maior que qualquer nome só não encontra nada, o `strpos` é linear e o tamanho da URL já tem limite no Lambda. Evita um código de erro a mais. (`api/internal/project/service.go`)

### Estrutura do código

- `API-13` · implementada — Toda request passa por handler, service e store, inclusive o favoritar. Não é por performance, que quem dita é o banco, e sim para o caminho ser sempre o mesmo e as regras do Projeto terem um lugar só. O handler lê e responde HTTP, o service aplica as regras e o store é o único que tem SQL. (`api/internal/project/`)
- `API-14` · implementada — Os pacotes são organizados por assunto, não por camada: `internal/project/` tem `handler.go`, `service.go`, `store.go` e os SQLs. Um assunto novo vira uma pasta nova, sem espalhar arquivos por pastas de camada. Hoje existe o `internal/health`; o `internal/project` entra com o CRUD. (`api/internal/project/`)
- `API-15` · parcial — O que não é de assunto nenhum fica num pacote com o nome do que faz: `internal/storage` para os arquivos no S3 e `internal/apierror` para o formato de erro. Já existem `internal/config` (variáveis de ambiente), `internal/logging` (logger da request no context) e `internal/server` (rotas e middlewares). Não existe `utils/` nem `common/`.
- `API-16` · decidida — A dependência vai num sentido só: `project` usa `storage` e `apierror`, e eles nunca usam `project`. O Go não compila import circular, então essa regra é garantida.
- `API-17` · implementada — O `cmd/api/main.go` só monta e liga as peças. As migrations ficam em `api/migrations/`. (`api/cmd/api/main.go`, `api/migrations/`)
- `API-18` · implementada — O service depende de uma interface do store, não do Postgres. Trocar o banco mexe só no store, e o service pode ser testado com um store em memória. (`api/internal/project/service.go`)

### Banco e migrations

- `API-19` · implementada — O store usa sqlc: os SQLs ficam em arquivos `.sql` e o código Go é gerado a partir deles e do schema. Uma coluna errada aparece quando o código é gerado, não com a API rodando. Não uso ORM porque esconderia o SQL, que é o que a ADR 0002 quis deixar à vista. (`api/internal/project/queries.sql`, `api/sqlc.yaml`)
- `API-20` · implementada — Cada ordenação é uma query separada no sqlc, porque cada uma tem uma chave de cursor diferente. O filtro de favoritos é opcional dentro da mesma query (`NOT favorites_only OR favorite`). (`api/internal/project/queries.sql`)
- `API-21` · implementada — As linhas `-- name:` do sqlc têm cara de comentário, mas são instrução para o gerador, não explicação. A regra de não comentar o código continua valendo.
- `API-22` · implementada — Migrations com golang-migrate: um arquivo `.up.sql` e um `.down.sql` por mudança, só SQL. O sqlc lê a pasta de migrations como schema, então o banco tem uma fonte da verdade só. (`api/migrations/`)
- `API-23` · implementada — No deploy, as migrations rodam num passo antes da API nova subir. Se alguma falhar, a versão nova não sobe e a antiga continua no ar. (`.github/workflows/deploy.yml`)
- `API-24` · decidida — Como a API antiga ainda roda depois da migration, toda migration precisa funcionar com o código antigo. Renomear ou remover coluna vira duas etapas: primeiro cria a nova, depois de um deploy apaga a antiga (expand/contract).
- `API-44` · implementada — O id do Projeto é `bigint GENERATED ALWAYS AS IDENTITY` e vai como número no JSON, igual ao `id: number` do front. O desempate por ordem de criação precisa de um id crescente, o que um UUID aleatório não dá. Sem autenticação (`OPS-13`), o id ser fácil de adivinhar não muda nada. (`api/migrations/000001_create_projects.up.sql`)
- `API-45` · implementada — O `name_key` usa `COLLATE "C"`, ordem por byte. Com a collation padrão, o Postgres do compose, o do CI e o Neon podem ordenar diferente, e a comparação de tupla do cursor passaria no teste e pularia item no ar. Como o `name_key` já vem sem acento e em minúsculas, a ordem por byte basta. (`api/migrations/000001_create_projects.up.sql`)
- `API-46` · implementada — Além do contrato, a tabela tem `created_at` e `updated_at`, para investigar incidente. O `updated_at` entrou com o `PATCH` (`API-53`). (`api/migrations/`)
- `API-47` · implementada — A normalização do nome é a mesma do `fold` do front: por caractere, decompõe (NFD), fica com o primeiro caractere e põe em minúscula. Usa o `golang.org/x/text`, mantido pelo time do Go. A API também tira os espaços das pontas de nome e cliente antes de validar e gravar. (`api/internal/project/name.go`, `api/internal/project/validation.go`)
- `API-48` · implementada — Cada índice entra na mesma migration da query que o usa. O 03 cria só `(name_key, id)`; os das outras Ordenações vêm com elas. (`api/migrations/000001_create_projects.up.sql`)
- `API-53` · implementada — O `updated_at` entrou numa migration nova, com `NOT NULL DEFAULT now()`, e o `PATCH` grava `now()`. A coluna nova funciona com o código antigo no ar (`API-24`). Não vai no JSON. Serve para investigar incidente e deixa pronto o lock otimista (`API-52`). (`api/migrations/000002_add_projects_updated_at.up.sql`)

### Erros e validação

- `API-25` · implementada — Status de erro: 400 para JSON que não dá para ler, 404 para Projeto que não existe, 422 para regra quebrada e 500 sem detalhe interno na resposta. O detalhe vai só para o log. (`api/internal/apierror/`)
- `API-26` · implementada — O 422 traz uma lista de `{ field, code, message }`. O `code` é o contrato estável, para um cliente que quer o próprio texto ou outro idioma. O `message` é o texto padrão, para quem não quer traduzir nada. Assim nenhum cliente precisa escrever frase para funcionar, e um código desconhecido cai na mensagem. (`api/internal/apierror/`)
- `API-27` · implementada — A validação tem três portas: formato no handler, regra de negócio no service (data final não antes da inicial) e constraint no banco como rede de segurança. (`api/internal/project/validation.go`, `api/migrations/`)
- `API-49` · implementada — O 422 traz todos os erros de uma vez, e o `message` é o mesmo texto do Zod, para o front pôr no campo sem traduzir. Nome com menos de duas palavras dá `two_words`, cliente vazio dá `required`, data ausente ou inexistente dá `invalid_date` e data final antes da inicial dá `before_start`, checado só com as duas datas válidas. (`api/internal/project/validation.go`)
- `API-50` · implementada — O corpo da request tem no máximo 64 KB. Passar disso, JSON quebrado ou tipo errado dão 400. Campo desconhecido é ignorado. Não há limite por campo: o limite do corpo já impede um nome gigante, sem criar um código de erro que o front não conhece. (`api/internal/project/handler.go`)
- `API-57` · risco — No `PATCH`, campo desconhecido também é ignorado (`API-50`). Um nome errado, como `favourite`, responde 200 sem mudar nada. Mantive a mesma regra do POST, para um cliente com campo novo não quebrar numa API antiga.
- `API-51` · implementada — Conteúdo depois do JSON (`{...}xyz`) também dá 400. O decoder do Go para no fim do primeiro objeto e aceitaria o resto calado. (`api/internal/project/handler.go`)

### Favoritar e remover

- `API-28` · implementada — Favoritar usa o próprio `PATCH /projects/:id`, sem rota extra. (`api/internal/project/handler.go`)
- `API-52` · implementada — O `PATCH` lê o Projeto, junta os campos enviados, valida e grava, sem trava. Duas edições ao mesmo tempo ficam com a última (last write wins), e uma pode apagar a outra. Aceito porque não tem login (`OPS-13`) e a janela é de milissegundos. A evolução é o lock otimista: o cliente devolve o `updated_at` que leu e a API responde 409 se ele mudou. (`api/internal/project/service.go`)
- `API-56` · implementada — O `PATCH` só confere os campos enviados. Se vier uma das datas, as duas são conferidas juntas, já com o valor gravado na outra. Assim um Projeto gravado antes de uma regra nova continua podendo ser favoritado; conferir o Projeto inteiro devolveria 422 por campos que o cliente nem mandou. (`api/internal/project/service.go`)
- `API-54` · implementada — O `PATCH` segue o JSON Merge Patch (RFC 7396): campo ausente não muda, `null` apaga. Como todo campo é obrigatório, `null` dá 422 com o mesmo código do valor vazio (`favorite` dá `required`). `{}` responde 200 sem gravar. O tipo `Optional[T]` separa ausente de `null`, e o `cover_key: null` do ticket 10 usa o mesmo tipo. (`api/internal/project/optional.go`)
- `API-55` · implementada — Id que não é número na rota dá 404, não 400: para quem chama, esse Projeto não existe. `+1` e `01` acham o Projeto 1; é o mesmo Projeto, sem risco, então não viram regra. (`api/internal/project/handler.go`)
- `API-29` · implementada — Remover apaga de vez. O modal de confirmação já protege contra engano. (`api/internal/project/handler.go`)
- `API-58` · implementada — O `DELETE` é uma query só, `DELETE ... RETURNING id`: sem linha devolvida, 404. Não lê antes de apagar, então dois `DELETE` ao mesmo tempo não respondem 204 os dois. No ticket 10 o `RETURNING` traz a `cover_key` para apagar a Capa do S3. (`api/internal/project/queries.sql`)

### Capa

- `API-30` · decidida — Capas ficam no S3. Localmente roda com o SeaweedFS, que fala a mesma API do S3, então não precisa de conta na AWS (`OPS-47`).
- `API-31` · decidida — A Capa sobe por URL pré-assinada: a API assina um endereço temporário e o navegador manda a imagem direto ao S3. Comecei com upload pela API, mas o Lambda aceita no máximo 6 MB por request e o base64 aumenta o arquivo em cerca de um terço. Isso deixa uns 4,5 MB úteis, abaixo dos 5 MB da Capa. Baixar o limite seria mudar o produto por causa da plataforma.
- `API-32` · decidida — O upload tem três passos: o front pede um endereço assinado à API, manda a imagem direto ao S3 e depois cria ou edita o Projeto informando a chave da imagem. O Projeto é gravado por último, porque é o banco que deixa o Projeto visível. Se algo falhar antes, ninguém vê nada quebrado.
- `API-33` · decidida — A Capa continua opcional, como na spec e no Figma.
- `API-34` · decidida — A API não confia na chave que o front manda. Ela só aceita chaves que ela mesma gera (`uploads/<uuid>`) e nunca uma URL: quem monta a URL é a API, então o card não carrega imagem de site de fora. Depois confere no S3 se o arquivo existe e o tamanho, lê só os primeiros bytes para checar a assinatura de PNG ou JPG, e uma constraint `UNIQUE` impede dois Projetos com a mesma imagem.
- `API-35` · decidida — O endereço assinado já limita o arquivo a 5 MB, e o S3 recusa na entrada o que passar disso.
- `API-36` · decidida — Imagem aprovada sai de `uploads/` para `covers/`. Uma regra de lifecycle do bucket, declarada no Terraform, apaga o que ficar em `uploads/` por mais de 1 dia. Isso limpa as imagens abandonadas sem job de conciliação.
- `API-37` · evolução — A UI otimista (mostrar o card antes da API responder, com a prévia local) ficou de fora pelo prazo.
- `API-38` · implementada — A página da listagem tem 20 Projetos: quatro linhas de cinco cards na tela de 1940px do Figma. (`api/internal/project/service.go`)
- `API-39` · implementada — "Hoje", para saber se um Projeto está encerrado, é a data em UTC, a mesma regra das datas do front. (`api/internal/project/service.go`)
- `API-40` · decidida — O bucket das Capas é privado, e o `cover_url` é um GET pré-assinado de algumas horas, gerado a cada resposta. Abrir o bucket ao público iria contra o Block Public Access. O custo é o navegador não reaproveitar a imagem em cache entre respostas, já que a URL muda.
- `API-41` · implementada — Se salvar falha sem um campo culpado (rede ou erro 500), aparece um aviso perto do botão, no estilo dos erros de campo, e o formulário mantém o que foi preenchido. Vale também para um 422 com um campo que o formulário não tem. O Figma não desenha esse estado. (`web/app/components/ProjectForm.vue`)
- `API-42` · implementada — Rotas com o `net/http` puro, sem chi nem outro roteador. Desde o Go 1.22 o `ServeMux` entende método e parâmetro (`GET /projects/{id}`), e os middlewares (request id, log, CORS) são funções curtas escritas aqui. Uma dependência a menos para explicar, e a spec já falava em `net/http`. (`api/internal/server/`)
- `API-43` · implementada — Driver do Postgres: `pgx/v5` com o pool dele (`pgxpool`), que é o que o sqlc gera para Go. O pool tem no máximo 2 conexões (`OPS-17`). (`api/cmd/api/main.go`)

## Front

### Geral e layout

- `FRT-01` · implementada — Código sem comentários. O contexto fica aqui.
- `FRT-02` · implementada — O logo é um SVG só, com o texto já convertido em path. Assim não preciso carregar a Encode Sans Expanded 400 só pra ele.
- `FRT-03` · implementada — "Novo projeto" é um link para `/projects/new`, porque leva a outra página. A rota entra junto com o formulário.
- `FRT-04` · implementada — O layout não tem largura máxima. Cada página define o próprio espaçamento, como no Figma.
- `FRT-05` · implementada — O Figma vale sobre qualquer decisão minha. Onde ele não desenha algo, reaproveito um padrão que ele já tem.
- `FRT-06` · implementada — A página de criação esconde a lupa com `definePageMeta({ search: false })`. O Topbar lê isso da rota, porque o layout renderiza o Topbar sem props. (`web/app/components/AppTopbar.vue`)
- `FRT-07` · implementada — Os ícones usam o path exportado do Figma dentro de componentes Vue, com `fill="currentColor"` no lugar da máscara. Assim a cor vem da classe e não fica presa no `#717171`.
- `FRT-08` · implementada — A API entra só depois de todas as telas do front. Até lá, criar, listar, editar, favoritar e remover passam pelas actions do store Pinia de projetos. Na hora de ligar a API, o formato dela fica só no store. Além do store, mudam só o `ProjectForm` e as páginas, para mostrar o erro e o aviso da API e pedir a listagem com `load()`. Listar, criar, editar e favoritar já passam pela API (`FRT-100`); o resto fica em memória até os próximos tickets. Não uso `localStorage` porque a capa teria que virar base64 e o espaço é limitado. (`web/app/stores/projects.ts`)
- `FRT-09` · implementada — O id e o Favorito inicial vêm da API (`FRT-100`). Na edição, a capa ganha uma URL temporária com `URL.createObjectURL` para o card mostrar, até o ticket da Capa (`FRT-101`). Com a API, essa URL vira a do S3. Liberar essas URLs entra junto com remover projeto. (`web/app/stores/projects.ts`)
- `FRT-100` · implementada — A troca do store pela API vai por ticket. No 03, listar e criar passaram a falar com a API, no 05, editar e favoritar, e no 06, remover; no 07, a Ordenação e o Filtro de Favoritos, com scroll infinito; e no 08, a Busca (`FRT-117`). A listagem busca a API uma vez por sessão e de novo depois de criar ou editar (`FRT-112`) ou trocar a Ordenação ou o filtro (`FRT-114`). O F5 mostra o que está salvo. O contador vem do `meta.total` e acompanha remover. (`web/app/stores/projects.ts`)
- `FRT-101` · implementada — Até o ticket da Capa, o formulário continua com o campo de Capa, como no Figma, mas a Capa escolhida não é enviada, e o card mostra a Capa padrão depois de salvar. (`web/app/pages/projects/new.vue`)
- `FRT-102` · implementada — A listagem não mostra nada até a primeira resposta da API, para não piscar "Nenhum projeto". Se a API falhar, aparece o aviso "Não foi possível carregar os projetos." no estilo dos erros de campo, sem botão de tentar de novo. O Figma não desenha nenhum dos dois estados. (`web/app/pages/index.vue`)
- `FRT-103` · implementada — O aviso de falha ao salvar (`API-41`) diz "Não foi possível salvar o projeto. Tente novamente.". (`web/app/components/ProjectForm.vue`)
- `FRT-104` · implementada — O endereço da API vem de `runtimeConfig.public.apiUrl` (`NUXT_PUBLIC_API_URL`, padrão `http://localhost:8080`). O store usa o `$fetch` do Nuxt e converte snake_case e camelCase; nenhum componente conhece o formato da API (`FRT-08`). (`web/app/stores/projects.ts`)
- `FRT-105` · implementada — O botão Salvar fica desabilitado enquanto a API não responde. Com a API de verdade, dois cliques seguidos criariam dois Projetos. O Figma não desenha esse estado. (`web/app/components/ProjectForm.vue`)
- `FRT-106` · implementada — A edição sempre busca o Projeto na API (`GET /projects/:id`), vindo da listagem ou depois de um F5. Um caminho só e o dado sempre fresco, ao custo de uma request por edição. A listagem fica na tela até a resposta chegar, sem estado de carregando, que o Figma não desenha. Até o ticket da Capa, se a API não manda Capa, a edição mostra a Capa escolhida antes no navegador. (`web/app/pages/projects/[id]/edit.vue`, `web/app/stores/projects.ts`)
- `FRT-107` · implementada — A estrela espera a API para mudar. Enquanto espera, fica com `aria-disabled` e ignora clique, para um clique duplo não desfazer o Favorito. Não uso `disabled` porque o navegador tiraria o foco do botão. A UI otimista continua fora (`API-37`). (`web/app/stores/projects.ts`, `web/app/components/ProjectCard.vue`)
- `FRT-108` · implementada — Falhas que o Figma não desenha: se a edição não consegue buscar o Projeto (404, rede ou 500), volta para a listagem. Se o salvar dá 404, o Projeto sai do store e a tela volta para a listagem. Se a estrela falha, fica como estava, sem aviso; o `aria-pressed` igual é o sinal. (`web/app/pages/projects/[id]/edit.vue`)
- `FRT-109` · implementada — O modal de Remoção espera a API. "Confirmar" fica com `aria-disabled` e ignora clique até a resposta, como a estrela (`FRT-107`), para um clique duplo não mandar dois `DELETE`. Enquanto espera, Cancelar, Esc e clique no fundo não fecham: quem decide é a resposta. A UI otimista continua fora (`API-37`). (`web/app/composables/useProjectRemoval.ts`)
- `FRT-110` · implementada — Se a Remoção falha (rede ou 500), o modal continua aberto e mostra "Não foi possível remover o projeto. Tente novamente." perto dos botões, no estilo do aviso de salvar (`FRT-103`). O Projeto fica na tela. O Figma não desenha esse estado. (`web/app/components/RemoveProjectModal.vue`)
- `FRT-111` · implementada — Um 404 no `DELETE` conta como Projeto removido: ele já não existe, que é o que o usuário pediu. O card sai do store, como no 404 do salvar (`FRT-108`). (`web/app/stores/projects.ts`)
- `FRT-112` · implementada — Criar ou editar um Projeto descarta a lista e recarrega a primeira página ao voltar para a listagem. A lista fica sempre igual ao banco, sem copiar a regra de ordem do SQL no front. O custo é uma request e perder a rolagem. (`web/app/stores/projects.ts`)
- `FRT-113` · implementada — A página seguinte carrega sem indicador. Se falhar, nada aparece e o sentinela tenta de novo quando sair e voltar para a tela. O Figma não desenha nenhum dos dois estados. O teste confere que nada aparece e que a nova tentativa funciona; sem o `catch` a tela seria a mesma, só com um erro solto no console. (`web/app/stores/projects.ts`)
- `FRT-114` · implementada — Trocar a Ordenação ou o Filtro de Favoritos mantém a lista atual até a primeira página nova chegar, sem estado de carregando, como na edição (`FRT-106`). Cada pedido da primeira página ganha um número e apaga o cursor da lista anterior, para o sentinela não pedir a página seguinte com ele. Resposta de um número antigo, inclusive de página seguinte, é descartada. (`web/app/stores/projects.ts`)
- `FRT-115` · implementada — Até o ticket 08, a Busca procurava só nos Projetos já carregados na listagem, e com o Filtro de Favoritos ligado só nos Favoritos. O 08 levou a Busca para a API (`FRT-117`) e o caso original voltou a ser testado: favoritar na Busca com o filtro ligado um Projeto fora da página carregada. (`web/app/app.nuxt.test.ts`)
- `FRT-116` · implementada — A listagem vazia do Figma aparece quando o `meta.total` é zero, e não quando a página veio vazia. Com o filtro ligado e nenhum Favorito continua "Nenhum projeto encontrado" (`FRT-54`). (`web/app/pages/index.vue`)
- `FRT-10` · implementada — A capa padrão é o PNG 2x exportado do Figma, porque a imagem dele é bitmap.
- `FRT-11` · implementada — A tab do navegador mostra "Gestor de projetos", definido em `app.head` no `nuxt.config.ts`. O favicon é um SVG só com o símbolo do logo, porque o texto do logo fica ilegível em 16px. O `favicon.ico` padrão do Nuxt saiu. (`web/nuxt.config.ts`)

### Busca

- `FRT-12` · implementada — O histórico das 5 últimas buscas fica no `localStorage`. É preferência do usuário, não precisa ir para a API. (`web/app/composables/useSearchHistory.ts`)
- `FRT-13` · implementada — A busca dispara no Enter, a partir de 3 caracteres, e leva para `/busca?q=termo`. Enter com o campo vazio volta para a listagem. (`web/app/components/AppTopbar.vue`)
- `FRT-14` · implementada — O Figma não desenha como fechar a busca, então fecha com Esc ou clicando fora.
- `FRT-15` · implementada — O "Pressione ENTER" está oculto no Figma. Usei como dica, que aparece quando o termo já tem 3 caracteres.
- `FRT-16` · implementada — A busca preenchida usa o mesmo raio de 16px da aberta, porque o Figma não define raio para ela.
- `FRT-17` · implementada — A busca não filtra a listagem, porque no Figma ela leva para a tela "Resultado da busca". A listagem só aplica o filtro de favoritos e a ordenação.
- `FRT-18` · implementada — "Resultado da busca" é uma rota própria (`/busca?q=`). O termo fica na URL, então F5 e o voltar do navegador mantêm o resultado. Termo com menos de 3 caracteres na URL volta para a listagem. (`web/app/pages/busca.vue`)
- `FRT-19` · implementada — O resultado compara só o nome, sem diferenciar maiúsculas nem acentos, e vem em ordem alfabética. A tela não tem filtro nem ordenação, como no Figma.
- `FRT-20` · implementada — O trecho que bate com a busca aparece com fundo `accent` e texto branco, como no Figma. Para os acentos não desalinharem o destaque, a comparação troca cada caractere pela letra sem acento, mantendo as posições do texto. (`web/app/utils/highlight.ts`)
- `FRT-21` · implementada — Sem resultado, aparece "Nenhum projeto encontrado", o mesmo texto da listagem. O Figma não desenha esse estado.
- `FRT-117` · implementada — O resultado da Busca tem estado próprio no store (itens, cursor e termo), separado da listagem. "Voltar" mostra a listagem na hora, sem request. Entrar no resultado sempre busca a primeira página, e uma resposta atrasada de um termo anterior é descartada, como na listagem. (`web/app/stores/projects.ts`, `web/app/pages/busca.vue`)
- `FRT-118` · implementada — Se a Busca falha (rede ou 500), aparece a mesma mensagem da listagem, "Não foi possível carregar os projetos.". O Figma não desenha esse estado, e "Nenhum projeto encontrado" diria uma coisa falsa. (`web/app/pages/busca.vue`)
- `FRT-119` · implementada — Favoritar procura o Projeto na listagem e no resultado da Busca e atualiza os dois com a resposta da API. Antes, um card do resultado que não estava nas páginas carregadas da listagem não favoritava. (`web/app/stores/projects.ts`)
- `FRT-120` · implementada — Favoritar no resultado da Busca um Projeto que a listagem não tem carregado marca a listagem como desatualizada, e "Voltar" busca a primeira página de novo. Sem isso, com o Filtro de Favoritos ligado, um Projeto favoritado na Busca sumiria da listagem até o F5. Inserir o Projeto localmente exigiria repetir a Ordenação do servidor no cliente. (`web/app/stores/projects.ts`)
- `FRT-121` · implementada — O Topbar e o `busca.vue` contam os 3 caracteres por code point (`[...termo].length`), como a API conta runes (`API-64`). Por unidade UTF-16, um emoji valia 2 e o termo passava no front e dava 422. (`web/app/utils/search.ts`)
- `FRT-122` · implementada — Remover um Projeto pelo resultado da Busca tira o card das duas listas e desconta o total uma vez. A listagem continua certa sem request. (`web/app/stores/projects.ts`)
- `FRT-123` · evolução — Salvar uma edição aberta a partir do resultado da Busca volta para a listagem, como hoje. Voltar para o resultado exigiria guardar a origem da navegação.
- `FRT-124` · implementada — A normalização existe em dois lugares: `NameKey` na API decide o que casa e `fold` no front decide o que destaca. Os testes das duas usam a mesma tabela de casos (acentos, ç, maiúsculas, emoji, "İ"). Um caso que divergir vira `risco` aqui. (`api/internal/project/name_test.go`, `web/app/utils/highlight.test.ts`)

### Formulário de criação e edição

- `FRT-22` · implementada — O Figma não é consistente no raio dos inputs: na criação, os de texto têm 8px e os de data 4px; na edição, a data tem 8px; na tela de validações, tudo tem 4px. Padronizei em 4px, o valor da tela de validações, que é a única que mostra todos os campos juntos. Assim o input não muda de forma quando entra em erro.
- `FRT-23` · implementada — Nome exige duas palavras e cliente exige uma, como dizem as mensagens do Figma. Palavra é o que sobra ao separar o texto por qualquer espaço em branco. (`web/app/schemas/project.ts`)
- `FRT-24` · implementada — Datas no passado são válidas, porque a listagem ordena projetos já encerrados. A data final precisa ser igual ou posterior à inicial, e o erro aparece nela. O exemplo do Figma com as duas datas em 01/01/2000 é só ilustração do estado de erro. (`web/app/schemas/project.ts`)
- `FRT-25` · implementada — As datas são comparadas como texto `YYYY-MM-DD`, sem `new Date`, para o fuso não deslocar um dia. (`web/app/schemas/project.ts`)
- `FRT-26` · implementada — O erro de cada campo aparece depois que o usuário sai dele. O botão fica desabilitado até o formulário ficar válido.
- `FRT-27` · implementada — O Figma não desenha o foco dos inputs. Uso a borda `primary`, a mesma cor da busca aberta, para quem navega pelo teclado ver onde está. Em erro, a borda continua vermelha.
- `FRT-28` · implementada — O input de data é o nativo do navegador. O ícone do navegador fica transparente por cima do ícone do Figma, e o "dd/mm/aaaa" fica escondido enquanto o campo está vazio e sem foco, porque o Figma mostra o campo vazio.
- `FRT-29` · implementada — A capa aceita .jpg e .png de até 5 MB, por seleção ou arrastando o arquivo. O limite e a mensagem de erro são decisões minhas: o Figma não desenha esse estado, então usei o mesmo estilo dos outros erros. (`web/app/schemas/project.ts`)
- `FRT-30` · implementada — Com a capa escolhida, a imagem substitui a dropzone e só tem o botão de remover, como no Figma. Para trocar, o usuário remove e escolhe outra.
- `FRT-31` · implementada — O tracejado da dropzone usa `border-dashed`. Não é idêntico ao "2, 2" do Figma, mas a diferença quase não aparece.
- `FRT-32` · implementada — O "Voltar" sai sem pedir confirmação, porque o Figma não tem esse modal.
- `FRT-33` · implementada — A edição fica em `/projects/:id/edit`. Se o id não existe no store, a página volta para a listagem sem mensagem. Como os dados ainda estão só em memória, isso acontece em todo F5. Com a API, o 404 segue o mesmo caminho. (`web/app/pages/projects/[id]/edit.vue`)
- `FRT-34` · implementada — O formulário sai de `new.vue` para um `ProjectForm`, usado na criação e na edição. Ele recebe os valores iniciais e uma função `save` assíncrona, que chama com os dados validados. Assim ele mostra o erro da API no campo e trava o duplo clique (`FRT-105`). As páginas só cuidam do título e da action do store. (`web/app/components/ProjectForm.vue`)
- `FRT-35` · implementada — Na edição, a capa atual aparece como prévia e pode ficar como está, ser removida ou ser trocada. O formulário envia a capa em três estados: `undefined` mantém, `null` remove e `File` troca.

### Listagem e cards

- `FRT-36` · implementada — A grade usa colunas de no mínimo 300px que esticam para ocupar a linha. A margem é de 40px à esquerda e 42px à direita, como no frame de 1940px do Figma, e assim a grade termina alinhada com a toolbar. Em 1940px dá exatamente as 5 colunas de 346px do Figma. Em telas menores a grade perde colunas sem deixar vazio à direita, e a capa mantém a proporção 346×231. Abaixo de 300px, a data por extenso não caberia no card. (`web/app/components/ProjectGrid.vue`)
- `FRT-37` · implementada — A capa padrão exportada do Figma vinha com a estrela e o menu embutidos na imagem. Apaguei os dois do PNG, porque em cards menores que 346px eles apareciam duplicados.
- `FRT-38` · implementada — No Figma, o primeiro card tem a estrela e o menu cerca de 2px mais baixos que os outros oito. Segui os oito, com o menu a 17px da base da capa.
- `FRT-39` · implementada — O espaço entre as linhas de cards é de 34px, e entre as colunas é de 32px. O bloco de cards do Figma tem 894px de altura, e duas linhas de 430px só fecham essa conta com 34px entre elas.
- `FRT-40` · implementada — A margem abaixo da última linha de cards é de 60px, a mesma entre a topbar e a toolbar. O Figma não define esse espaço.
- `FRT-41` · implementada — Nome e cliente longos cortam com reticências, e o texto inteiro aparece no `title`. O Figma não mostra esse caso.
- `FRT-42` · implementada — As datas do card aparecem por extenso ("01 de setembro de 2024") com `Intl` em UTC, para o fuso não puxar a data um dia para trás. (`web/app/utils/formatDate.ts`)
- `FRT-43` · implementada — "Voltar" + título viraram o componente `PageHeading`, usado no novo projeto e no resultado da busca, que têm a mesma posição no Figma. A grade de cards virou `ProjectGrid`, usada na listagem e no resultado. (`web/app/components/PageHeading.vue`)
- `FRT-44` · implementada — A listagem carrega as próximas páginas com scroll infinito, porque o Figma não desenha paginação e assim o layout fica igual. Um sentinela depois da grade, observado com 600px de folga, pede a próxima página; a cada página nova e a cada troca da lista ele volta a ser observado, para carregar de novo se ainda estiver na tela. Pelo prazo, voltar da edição não restaura a posição da rolagem. (`web/app/composables/useInfiniteScroll.ts`)

### Ordenação

- `FRT-45` · implementada — Empate na ordenação desempata pelo nome, com a regra da ordem alfabética, e depois pelo id, do mais antigo para o mais novo. A mesma cadeia vale nos três critérios e virou `ORDER BY` na API (`API-20`). (`api/internal/project/queries.sql`)
- `FRT-46` · implementada — O desempate pela ordem de criação não tinha teste que falhasse sem ele no store em memória. Com a ordem vinda da API, o teste HTTP cria dois Projetos com o mesmo nome normalizado e confere a ordem dos ids. (`api/internal/project/http_test.go`)
- `FRT-47` · implementada — Em "Próximos da finalização", os encerrados ficam no fim, do encerrado mais recentemente para o mais antigo. O que acabou ontem importa mais que o de um ano atrás. A regra fica na API (`API-06`). (`api/internal/project/queries.sql`)
- `FRT-48` · implementada — Projeto com data final igual a hoje ainda não está encerrado. O último dia ainda é de trabalho.
- `FRT-49` · implementada — A ordenação fica só no Pinia: sobrevive à navegação e volta para alfabética no F5. O teste não pede persistência.
- `FRT-50` · implementada — O select de ordenação é feito à mão, porque o Figma desenha a lista aberta com um estilo que o `<select>` nativo não permite. Ele segue o padrão de combobox do APG, com setas, Home/End, Enter e Esc. (`web/app/components/SortSelect.vue`)
- `FRT-51` · implementada — O Figma não desenha opção ativa nem hover no select. A opção ativa ganha o fundo `background`, para quem usa o teclado ver onde está. A opção selecionada não tem marcação, como no Figma.
- `FRT-52` · implementada — Cada opção do select tem os 54px medidos no Figma. Com a borda de 1px em cima e embaixo, a lista fica com 164px em vez de 162px. Preferi manter a medida das opções e aceitar os 2px.

### Favoritos

- `FRT-53` · implementada — O toggle "Apenas Favoritos" ligado usa a cor `accent`, como no Figma. A transição de 150ms é minha.
- `FRT-54` · implementada — Com o filtro ligado e nenhum favorito, aparece "Nenhum projeto encontrado". O Figma não desenha esse estado.
- `FRT-55` · implementada — O contador "(9)" conta todos os projetos, mesmo com o filtro ligado, como no Figma.
- `FRT-56` · implementada — O Filtro de Favoritos fica só no Pinia, como a Ordenação: sobrevive à navegação e desliga no F5. Na URL fica só a Busca.
- `FRT-57` · implementada — Desfavoritar com o filtro ligado tira o card da grade na hora, com a animação de saída, como na Remoção.
- `FRT-58` · implementada — No resultado da Busca a estrela funciona, mas não tem Filtro de Favoritos, como no Figma. Desfavoritar ali não tira o card.
- `FRT-59` · implementada — A estrela tem rótulo fixo "Favoritar <nome do Projeto>" e o estado só em `aria-pressed`. Trocar o rótulo junto com o estado faz o leitor de tela anunciar "Desfavoritar, pressionado", e sem o nome os cards ficam iguais para quem não vê. (`web/app/components/ProjectCard.vue`)
- `FRT-60` · implementada — O Figma não desenha hover nem foco na estrela. Ela ganha anel de foco só no teclado (`focus-visible`) e fica sem hover. O anel é duplo, branco por dentro e `primary` por fora, para aparecer sobre Capa clara ou escura: na Capa padrão, que é roxa, quem aparece é o branco.
- `FRT-61` · implementada — Enter e Espaço na estrela e no switch "Apenas Favoritos" vêm do `<button>` nativo. Não têm teste automatizado, porque o happy-dom não transforma tecla em clique; foram conferidos no navegador.
- `FRT-62` · implementada — Os testes do Filtro de Favoritos conferem a lista filtrada, e não só o `aria-checked` do switch. Sem o `v-model`, o `defineModel` do `ToggleSwitch` guarda o estado sozinho: o switch aparece ligado e a lista não filtra.
- `FRT-63` · implementada — Favoritar e o Filtro de Favoritos já funcionavam antes da spec própria. Os testes desse comportamento são de caracterização: nascem verdes, então cada um é visto falhando com o código quebrado de propósito antes de ser aceito, para provar que testa alguma coisa.

### Remoção

- `FRT-64` · implementada — Os três pontos do card abrem um menu com "Editar" e "Remover", como no Figma. Os itens são separados por uma linha de 1px na cor `background`.
- `FRT-65` · implementada — Só um menu de card fica aberto por vez. Qual está aberto fica num composable de módulo, não no store de projetos, porque é estado de interface e não dado do projeto. A chave é a instância do card, não o id, porque o mesmo projeto pode aparecer em mais de um card. (`web/app/composables/useProjectMenu.ts`)
- `FRT-66` · implementada — "Remover" entra no menu de três pontos do card, abaixo de "Editar", com o ícone de lixeira. Vale na listagem e no resultado da busca, porque os dois usam o mesmo card.
- `FRT-67` · implementada — O modal de remoção segue o frame "Remover Projeto - Desktop" do Figma. É um `<dialog>` nativo aberto com `showModal()`, que já prende o foco e deixa o fundo inerte. (`web/app/components/RemoveProjectModal.vue`)
- `FRT-68` · implementada — Existe um modal só, renderizado no layout. O Projeto a remover fica num composable de módulo, como o menu do card, porque é estado de interface e não dado do projeto. (`web/app/composables/useProjectRemoval.ts`)
- `FRT-69` · implementada — Cancelar, Esc e clique no fundo fecham o modal sem remover. O Figma não desenha um X, então não tem.
- `FRT-70` · implementada — Ao cancelar, o foco volta para os três pontos do card. Ao remover, o card some e o foco vai para o título da página.
- `FRT-71` · implementada — Depois de remover não aparece mensagem: o card some e o contador atualiza. O Figma não desenha toast.
- `FRT-72` · implementada — Removendo o último Projeto, a listagem volta ao estado vazio. No resultado da busca, aparece "Nenhum projeto encontrado" e a página continua lá.
- `FRT-73` · implementada — No store, remover tira o Projeto da lista e libera a URL temporária da capa com `URL.revokeObjectURL`.
- `FRT-74` · implementada — O modal abre com o foco em "Cancelar", a ação que não apaga nada, como recomenda o padrão de `alertdialog` do APG. Um Enter sem pensar não remove o Projeto.
- `FRT-75` · implementada — O modal usa `role="alertdialog"`, com o título como rótulo e o texto com o nome do Projeto como descrição, para o leitor de tela anunciar o que vai ser removido.
- `FRT-76` · implementada — No modal, o nome longo quebra em várias linhas em vez de cortar, porque é a confirmação do que vai sumir de vez.
- `FRT-77` · implementada — A lixeira do modal e do item "Remover" usa o `IconTrash`, com a cor vinda da classe.
- `FRT-78` · implementada — Clicar em "Remover" fecha o menu do card antes de abrir o modal.
- `FRT-79` · implementada — A remoção é testada montando o `app.vue` inteiro nas rotas `/` e `/busca`, com o store real, mais o `remove` do store. Montar só a página, como nos outros testes, deixaria o modal de fora, porque ele fica no layout. O modal não tem teste isolado. (`web/app/app.nuxt.test.ts`)

### Animação e foco

- `FRT-80` · implementada — O helper que monta o app nos testes desliga os stubs de `<Transition>` e `<TransitionGroup>` do `@vue/test-utils`, porque o `AnimatePresence` é feito sobre eles e, com o stub, a saída nunca termina. Ele também liga `MotionGlobalConfig.skipAnimations`, para a saída terminar na hora e o happy-dom não reclamar de animação cancelada. O código da aplicação não muda por causa dos testes. (`web/test/app.ts`)
- `FRT-81` · implementada — As animações usam `motion-v` (Motion para Vue), registrado pelo módulo `motion-v/nuxt`. Daria para fazer com CSS e `<TransitionGroup>`, mas preferi uma lib: a saída do `<dialog>` em CSS não anima no Firefox, e a mesma API cobre modal e grade.
- `FRT-82` · implementada — O `motion-v` aumentou o JavaScript do cliente de 361 kB para 518 kB (de 127 kB para 178 kB com gzip). Aceitei o custo pela animação de saída e de layout, que em CSS puro não funcionaria em todos os navegadores.
- `FRT-83` · implementada — O modal anima na entrada e na saída: o fundo faz fade e a caixa faz fade com scale de 0.95 para 1. Dura 150ms, como o toggle de favoritos, com `ease-out` entrando e `ease-in` saindo. O Figma não define animação.
- `FRT-84` · implementada — Com `prefers-reduced-motion`, o `MotionConfig` com `reducedMotion="user"` corta scale e reposicionamento e mantém só o fade.
- `FRT-85` · implementada — Os cards da grade animam ao entrar, sair e mudar de lugar, em 150ms. Vale para remover, criar, favoritar com o filtro ligado e mudar a ordenação, na listagem e na busca, porque todos passam pela `ProjectGrid`.
- `FRT-86` · implementada — O menu do card continua sem animação, porque fica fora do escopo da remoção.
- `FRT-87` · implementada — O `close()` do `<dialog>` tira o modal da tela na hora, sem esperar a animação de saída. Por isso o `<dialog>` fica montado, e o fundo e a caixa ficam dentro de um `AnimatePresence`. Cancelar, Confirmar e o clique no fundo limpam o Projeto pendente, a saída anima e só no fim o `close()` roda e o foco volta. O Esc cai no evento `cancel`, que tem o padrão cancelado e passa pelo mesmo caminho. O `::backdrop` fica transparente e o fundo escuro é um elemento animado.
- `FRT-88` · implementada — Ao confirmar, o Projeto sai do store quando a API confirma a Remoção (`FRT-109`). O modal e o card animam a saída juntos.
- `FRT-89` · implementada — O texto do modal fica numa coluna de 366px, como no Figma, e o nome do Projeto quebra linha dentro dela. O botão "Confirmar" ocupa o resto da linha depois do "Cancelar" de 226px, o que dá os 260px do Figma.
- `FRT-90` · implementada — O fundo do modal tem `backdrop-blur` de 10px sobre a cor `overlay`, como o "Background blur" do Figma.
- `FRT-91` · implementada — O foco vai para "Cancelar" de forma explícita depois do `showModal()`, sem depender do foco automático do navegador.
- `FRT-92` · implementada — Os títulos das páginas têm `tabindex="-1"` para receber o foco depois da Remoção. Como o foco vem por script, o contorno fica escondido.
- `FRT-93` · implementada — O fundo escuro do modal é `aria-hidden`, porque só serve para fechar com o clique. Quem usa teclado fecha com Esc ou "Cancelar".
- `FRT-94` · implementada — O helper que monta o app nos testes desmonta cada app ao fim do teste com `enableAutoUnmount` e limpa o Projeto pendente. Sem isso, os apps de testes anteriores ficavam no `document` e respondiam ao mesmo estado de remoção.
- `FRT-95` · implementada — A grade usa `AnimatePresence` no modo `popLayout`: o card que sai deixa o fluxo na hora, e os outros deslizam para o lugar enquanto ele some. Por isso a lista tem `position: relative`.
- `FRT-96` · implementada — Os cards também animam a entrada ao abrir a página. Desligar isso tiraria a animação do Projeto recém-criado, porque a listagem é montada de novo depois de salvar.
- `FRT-97` · implementada — Quando a grade fica vazia, o último card anima a saída e só depois aparece "Nenhum projeto encontrado". Vale na busca e com o filtro de favoritos. Na listagem, ao remover o último Projeto, a página troca para o estado vazio na hora: esperar a animação ali faria o foco ir para o título "Projetos" e se perder quando a página trocasse.
- `FRT-98` · implementada — A animação de entrada e saída fica em `utils/motion.ts`, usada pelo modal e pela grade. (`web/app/utils/motion.ts`)
- `FRT-99` · implementada — Se o usuário aperta Esc duas vezes seguidas, o Chrome fecha o `<dialog>` na segunda sem deixar a página impedir, e a saída do modal é cortada. É uma proteção do navegador contra páginas que prendem o usuário, então não tem como evitar. O fechamento e o foco continuam certos.

## Testes, infra e deploy

### Testes

- `OPS-01` · implementada — Vitest no front, rodando no GitHub Actions. O Cypress ficou fora pelo prazo: o teste de fumaça do deploy cobre o sistema no ar.
- `OPS-02` · implementada — Na API, a maioria dos testes faz uma request HTTP de verdade contra um Postgres de verdade. O risco maior está no SQL (cursor, chave calculada, filtro opcional), e um store falso não roda SQL: o teste passaria com o SQL errado. (`api/internal/project/http_test.go`)
- `OPS-03` · parcial — Teste de unidade com dublês só em dois casos: funções puras com muitos casos (normalização do nome, ida e volta do cursor) e caminhos de falha, como o store falhar e a imagem precisar ser apagada. Dublê serve para simular falha, não para simular SQL. As funções puras já têm teste; o caminho de falha com dublê entra com a Capa.
- `OPS-04` · decidida — Cada regra é testada uma vez só, no nível onde o risco aparece. Testar a mesma regra em dois níveis dobra a manutenção sem dar mais garantia.
- `OPS-05` · implementada — Os testes da API rodam com o mesmo `go test ./...` na máquina e no CI. Rodar a integração só no CI quebraria o ciclo do TDD justo no SQL. Os testes leem `TEST_DATABASE_URL`, e não `DATABASE_URL`, para nunca baterem no Neon por engano. (`.github/workflows/api.yml`)
- `OPS-06` · decidida — Nos testes, o `storage` é sempre falso. O S3 não é onde está o risco, e o S3 local (`OPS-47`) só entra rodando a app.
- `OPS-07` · implementada — O schema do formulário de projeto tem teste no Vitest (`npm test`). O Cypress ficou fora pelo prazo (`OPS-01`).
- `OPS-08` · implementada — Testes de componente usam `@nuxt/test-utils` com `@vue/test-utils` e `happy-dom`. Toda feature é feita com TDD, então eu precisava montar páginas e componentes no Vitest. Os arquivos `*.nuxt.test.ts` rodam no ambiente Nuxt, e o resto continua em node. (`web/test/`)
- `OPS-09` · implementada — Os testes ficam no nível mais alto possível. As páginas são montadas pela rota com o store real, e o `ProjectForm` é testado através delas, sem teste isolado. Antes de extrair o formulário da criação, um teste trava o comportamento atual da página.
- `OPS-58` · implementada — Os testes da API aplicam as migrations com o golang-migrate como biblioteca, na mesma versão do pipeline, e limpam a tabela a cada teste. Assim continua um comando só, `go test ./...`, na máquina e no CI. (`api/internal/testdb/`)
- `OPS-60` · implementada — No front, a API é simulada por um fake em memória ligado no `registerEndpoint` do `@nuxt/test-utils`, sem MSW. Os testes montam o estado pelo fake e conferem o que foi gravado nele. (`web/test/fake-api.ts`)
- `OPS-61` · implementada — O happy-dom não dispara o `IntersectionObserver`. O teste troca o observer por um dublê que o teste dispara à mão, como se o sentinela tivesse entrado na tela. (`web/test/intersection.ts`)

### Configuração e segurança

- `OPS-10` · implementada — A configuração vem de variáveis de ambiente: o mesmo binário roda local, no CI e no Lambda, mudando só os endereços. O `.env` fica fora do git e o `.env.example` sobe só com os nomes. (`api/internal/config/`, `api/.env.example`)
- `OPS-11` · implementada — Variável obrigatória sem valor faz a API se recusar a ligar, com mensagem dizendo qual falta. Assim o deploy falha e a versão anterior continua no ar, em vez de o usuário descobrir o erro. Só o que é seguro de errar tem valor padrão (porta e nível de log). (`api/internal/config/`)
- `OPS-12` · implementada — O CORS libera só o endereço do front, que vem do `FRONT_URL`. Hoje um `*` quase não faria diferença, porque não existe login com cookie, mas a API já fica certa para quando existir. O CORS protege o usuário no navegador, não a API: um `curl` ignora o CORS, e quem barra dado ruim são as validações. O `FRONT_URL` precisa ser uma origem (`https://front.example`, sem caminho nem barra no fim). Se não for, a API não liga: uma barra a mais bloquearia o front em silêncio, com o `/health` dando 200. (`api/internal/server/cors.go`)
- `OPS-13` · risco — A API não tem autenticação, porque o teste não pede. Qualquer pessoa com o endereço consegue criar, editar ou apagar Projetos. É um risco conhecido, que num produto real seria a primeira coisa a resolver.
- `OPS-14` · implementada — docker-compose sobe só Postgres e um S3 local (SeaweedFS, `OPS-47`). A API e o Nuxt rodam direto na máquina. (`api/compose.yaml`)
- `OPS-47` · implementada — O S3 local é o SeaweedFS, e não o MinIO. O MinIO parou de publicar a imagem Docker gratuita, e a imagem atual do LocalStack só liga com token de conta. O SeaweedFS é open source, sobe sem login e fala a API do S3, então o `storage` usa o mesmo código local e na AWS. (`api/compose.yaml`)

### Deploy e observabilidade

- `OPS-15` · implementada — A API roda no AWS Lambda ([ADR 0003](./adr/0003-api-no-lambda.md)), com o mesmo `net/http` atrás do Lambda Web Adapter. Comparei com Render, Railway, Fly.io e Cloud Run. O Render grátis dorme e leva cerca de 1 minuto para acordar, e o Postgres dele expira em 30 dias. Um binário Go no Lambda acorda rápido, cabe no plano sempre grátis (1 milhão de requests por mês) e usa o S3 com permissão da própria AWS, sem chave de acesso. A AWS também está nos diferenciais da vaga. (`infra/lambda.tf`)
- `OPS-16` · implementada — Só a porta de entrada muda para rodar no Lambda. Handler, service e store são os mesmos, porque as camadas não sabem onde rodam. (`api/cmd/api/main.go`)
- `OPS-17` · implementada — O banco é Postgres no Neon, que não expira no plano grátis. A API usa o pooler do Neon e no máximo 2 conexões por cópia, porque o Lambda pode abrir muitas cópias ao mesmo tempo e o Postgres tem limite de conexões.
- `OPS-44` · implementada — A API usa a URL do pooler (`DATABASE_URL`) e as migrations usam a conexão direta (`DATABASE_URL_UNPOOLED`). O pooler reaproveita a conexão a cada transação, e a trava que o golang-migrate pega para duas migrations não rodarem juntas vale para a conexão inteira. Pelo pooler, ela poderia ser perdida no meio. (`.github/workflows/deploy.yml`)
- `OPS-18` · implementada — O deploy é um pipeline no GitHub Actions: testes, depois migrations, depois atualização do Lambda. Cada etapa só roda se a anterior passou, então código sem teste verde não vai para o ar. É o mesmo passo separado de migration decidido acima. (`.github/workflows/deploy.yml`)
- `OPS-19` · implementada — A infraestrutura da AWS fica descrita em código com Terraform, no repositório, em vez de ser criada clicando no console. Assim dá para recriar tudo igual, revisar mudança de infra num PR e ver o plano antes de aplicar. Comecei com SAM, que é mais simples para uma infra pequena só na AWS, mas troquei porque a Clicksign usa Terraform: prefiro mostrar a ferramenta do time. (`infra/`)
- `OPS-20` · implementada — O `terraform plan` compara a planta com a AWS de verdade, então uma mudança feita na mão no console aparece como diferença e o `apply` desfaz. O SAM (CloudFormation) compara só com a planta anterior e deixaria a mudança passar. Mesmo assim, a regra é não mexer em infra pelo console.
- `OPS-36` · implementada — O Terraform cuida da infra, que muda pouco. O código, que muda a cada PR, é publicado pelo pipeline com a CLI da AWS: sobe o binário, publica uma versão e vira o alias `live`. O Terraform ignora o código e a versão do alias (`ignore_changes`), senão cada deploy apareceria no `plan` como mudança feita escondida. Assim o rollback é só virar o alias, sem `terraform apply`. (`infra/lambda.tf`)
- `OPS-49` · implementada — A senha do banco chega ao Lambda como variável de ambiente, posta pelo pipeline a partir de um secret do GitHub, e nunca passa pelo Terraform. O Terraform ignora as variáveis de ambiente, como já ignora o código (`OPS-36`), então a senha não vai para o estado em texto aberto. A versão do Lambda congela código e variáveis juntos, e o rollback do alias volta os dois. Para trocar uma senha vazada: troca no Neon, troca o secret e roda o deploy. Não usei o Secrets Manager porque a rotação automática dele só existe para bancos da AWS (com o Neon seria um Lambda a mais) e ela só encurta o tempo que uma senha vazada vale, não detecta o vazamento. (`.github/workflows/deploy.yml`)
- `OPS-50` · implementada — O Lambda recebe um zip com o binário Go, no runtime `provided.al2023` e em arm64 (Graviton), com o Lambda Web Adapter como layer numa versão fixa. O binário não depende de nada da máquina, então uma imagem de container só traria peças a mais (repositório no ECR, build da imagem, imagem para manter). O arm64 custa cerca de 20% menos por segundo, e o Go compila para ele só mudando o `GOARCH`. (`infra/lambda.tf`)
- `OPS-51` · implementada — O teto de cópias do Lambda é a cota da conta, 50. Eu queria um limite de 10 na função (`reserved concurrency`), mas a AWS recusou: numa conta nova, o mínimo de cópias livres é igual à cota inteira, então não sobra nada para reservar. Com 50 cópias e 2 conexões cada, são no máximo 100 conexões no pooler do Neon, que aguenta. Esse teto não limita pedidos por segundo: cada cópia atende um pedido por vez e logo pega o próximo. Junto vem um alarme do AWS Budgets em US$ 1 por mês, que avisa por e-mail no mesmo dia em vez de na fatura. O e-mail entra no Terraform como variável, a partir de um secret do GitHub. Quando a cota subir, o limite de 10 volta. (`infra/budget.tf`)
- `OPS-56` · implementada — A role de escrita do pipeline é admin (`AdministratorAccess`), e a de leitura usa a `ReadOnlyAccess` da AWS mais a escrita só no `.tflock` (`OPS-40`). O `terraform apply` cria roles do IAM, e quem cria role pode criar uma role de admin para si: escrever uma política menor só esconderia isso. O que segura a role de escrita é o OIDC entregar ela só para a branch `main` (`OPS-39`). Uma política sob medida com permission boundary fica como evolução. (`infra/github_oidc.tf`)
- `OPS-52` · risco — Não existe limite de pedidos por segundo: a Function URL não tem, e o limite de cópias não faz isso (`OPS-51`). Um loop contra a URL gasta pouco dinheiro na AWS, mas mantém o Neon acordado e pode gastar a cota de horas do plano grátis. A defesa seria um API Gateway ou WAF na frente, que fica como evolução.
- `OPS-53` · implementada — No ar, o CORS continua só na API (`OPS-12`), e a Function URL fica sem CORS configurado. Se os dois respondessem, a AWS mandaria o cabeçalho duplicado e o navegador bloquearia. Ficar na API mantém o mesmo comportamento, já testado, na máquina e no Lambda (`OPS-16`). (`infra/lambda.tf`)
- `OPS-54` · implementada — O grupo de logs do Lambda é criado pelo Terraform com retenção de 14 dias. Sem isso, os logs ficam para sempre e acumulam custo. Duas semanas bastam para investigar uma reclamação pelo `X-Request-Id`. (`infra/lambda.tf`)
- `OPS-55` · implementada — O Lambda tem 256 MB e tempo-limite de 10 segundos. No Lambda a CPU vem junto com a memória, e 256 MB acorda e responde mais rápido que 128 MB, ainda folgado no plano grátis. A checagem de prontidão do Web Adapter fica no padrão: ele bate em `/`, que dá 404, e isso já conta como pronto. Apontar para o `/health` faria a API nem ligar com o banco fora, e o `/health` não conseguiria responder 503. (`infra/lambda.tf`)
- `OPS-57` · implementada — O deploy também roda por botão (`workflow_dispatch`), só a partir da `main`. Trocar um secret ou uma variável do GitHub não gera commit, então sem o botão a troca de senha (`OPS-49`) só chegaria ao Lambda no próximo push. Disparado de outra branch, o workflow pula tudo, e a role de escrita também recusaria (`OPS-39`). (`.github/workflows/deploy.yml`)
- `OPS-37` · implementada — O estado do Terraform fica num bucket S3 com versionamento, criptografia e trava pelo próprio S3 (`use_lockfile`), porque a empresa vive na AWS e esse é o padrão por lá. O bucket do estado é criado por uma planta separada em `infra/bootstrap/`, com estado local só nela. É o ovo e a galinha: esse bucket nasce uma vez e não muda mais. O resto da infra fica em `infra/` e usa o bucket. Com o estado fora da minha máquina, o pipeline também consegue rodar o `plan`. (`infra/bootstrap/`)
- `OPS-38` · implementada — O GitHub Actions entra na AWS por OIDC: cada execução recebe um token assinado pelo GitHub e troca por uma permissão temporária. Não existe chave de acesso guardada nos segredos do repositório, então não há senha que possa vazar e valer para sempre. (`infra/github_oidc.tf`)
- `OPS-39` · implementada — São duas roles. A de leitura serve aos PRs (testes e `terraform plan`). A de escrita só é entregue para a branch `main` (migrations, publicação do código, alias e `apply`). Um PR roda o workflow que o próprio PR trouxe, então um PR malicioso, até de fork, só conseguiria ler. (`infra/github_oidc.tf`)
- `OPS-40` · implementada — A role de leitura pode escrever só no arquivo de trava do estado (`.tflock`), porque o `plan` pega a trava antes de ler. Em mais nenhum lugar. (`infra/github_oidc.tf`)
- `OPS-41` · risco — Sem proteção de branch (`OPS-35`), quem tem acesso ao repositório pode dar push direto na `main` e usar a role de escrita. Hoje só eu tenho acesso. Num time, a proteção de branch fecha esse buraco.
- `OPS-42` · implementada — Tudo roda em `us-east-1`, e o Neon fica na mesma região. É a região padrão da AWS, mais barata fora do plano gratuito e onde os serviços chegam primeiro. API e banco ficam juntos porque cada request vai e volta ao banco, e separar os dois faria todo request pagar essa distância. O custo é a latência maior para quem acessa do Brasil, em cada request do navegador até a API.
- `OPS-43` · risco — Na minha máquina, a AWS CLI usa o usuário root, pelo prazo. O risco é menor por três motivos: o root tem MFA, o `aws login` guarda só credenciais temporárias, sem access key do root, e o pipeline e o Lambda nunca usam o root, só as roles do OIDC com permissão mínima. Sem o prazo, eu criaria um usuário administrador para o dia a dia.
- `OPS-21` · implementada — Front na Vercel, servido pelo Nitro da própria Vercel. O endereço da API entra pelo `NUXT_PUBLIC_API_URL`, cadastrado como Config e não como segredo: o navegador chama a API direto, então a URL é pública de qualquer jeito. Quem barra chamada de fora é a API (`OPS-12`). O `FRONT_URL` do GitHub aponta para o domínio da Vercel. (https://clicksign-project-manager-six.vercel.app)
- `OPS-22` · implementada — Os logs são estruturados em JSON com o `slog`, que já vem no Go. Cada request ganha um id que aparece em todas as linhas de log dela e volta no cabeçalho `X-Request-Id`. Com uma reclamação de usuário, o id leva à história inteira do pedido. Métricas e traces ficam para depois, pelo prazo. Se um handler entra em pânico, a resposta vira 500 sem detalhe e o log registra o pânico com o stack e o mesmo id. (`api/internal/server/requestlog.go`)
- `OPS-23` · implementada — O `/health` consulta o banco, com tempo-limite de 2 segundos. Isso pega o que o fail fast não pega, como uma senha errada. (`api/internal/health/`)
- `OPS-48` · risco — O `/health` disputa as 2 conexões do pool com as outras requests. Com duas consultas lentas segurando as conexões por mais de 2 segundos, ele daria 503 com o banco saudável. Não acontece no ar, porque cada cópia do Lambda atende uma request por vez, e isso vale também com o CRUD: as duas conexões nunca ficam ocupadas ao mesmo tempo por requests diferentes.
- `OPS-45` · implementada — O `X-Request-Id` é sempre gerado pela API, mesmo que a request já chegue com um. Sem autenticação, aceitar o id de fora deixaria qualquer um sujar os logs com id falso ou repetido. O CORS expõe o cabeçalho para o front conseguir mostrar o id num erro. (`api/internal/server/requestlog.go`)
- `OPS-24` · implementada — Cada deploy publica uma versão imutável do Lambda, e o alias `live` aponta para a versão que atende os usuários. Depois de mudar o alias, o pipeline chama o `/health` (teste de fumaça). Se falhar, o alias volta para a versão anterior. O rollback leva segundos, porque a versão antiga continua guardada e não precisa de build. (`.github/workflows/deploy.yml`)
- `OPS-25` · evolução — Para o teste existe só o ambiente de produção. Com mais tempo: um ambiente de dev (a mesma planta do Terraform com outras variáveis e um branch do banco no Neon) com teste de fumaça, e produção com deploy canário pelo CodeDeploy, mandando parte do tráfego para a versão nova e voltando sozinho se os alarmes dispararem. Canário com o tráfego do teste não mediria nada.
- `OPS-26` · evolução — Outra evolução: rodar o teste de fumaça na versão nova antes de mudar o alias, com um hook de pré-tráfego do CodeDeploy, para nenhum usuário ver uma versão quebrada.
- `OPS-27` · evolução — Com várias cópias rodando atrás de um health check, eu separaria liveness (raso, reinicia) de readiness (consulta o banco, só tira do tráfego), como no Kubernetes. Assim uma piscada do banco não reinicia todas as cópias juntas.

### Qualidade e CI

- `OPS-28` · implementada — Quality gate local: Husky e lint-staged ficam num `package.json` na raiz do monorepo, porque o gate é do repositório e não só do front. Cada pasta tem a própria config do lint-staged (`web/.lintstagedrc.mjs` e `api/.lintstagedrc.mjs`), e o hook roda só `lint-staged`: com mais de uma config, cada tarefa roda no diretório da sua, então a config do `@nuxt/eslint` resolve os arquivos a partir de `web/` sem precisar de `--cwd`. (`.husky/pre-commit`)
- `OPS-29` · implementada — ESLint via `@nuxt/eslint`, que já conhece auto-imports, Vue e TS. O Prettier cuida da formatação e o `eslint-config-prettier` desliga as regras de estilo do ESLint, para os dois não brigarem.
- `OPS-30` · implementada — Prettier igual ao estilo que o código já tinha: sem ponto e vírgula, aspas simples, trailing comma e 100 colunas. Os `.md` de `docs/` ficam fora do Prettier.
- `OPS-31` · implementada — O pre-commit roda só o lint-staged. Testes e typecheck rodam no projeto inteiro e deixariam cada commit lento.
- `OPS-32` · implementada — A primeira formatação do código existente vai num commit separado, para não misturar estilo com mudança real.
- `OPS-33` · implementada — As páginas têm um único elemento raiz (`div` com `flex flex-1 flex-col`, para manter o `flex-1` do layout), porque o Nuxt precisa de raiz única para transições de página e `KeepAlive`. O Topbar virou `AppTopbar` para cumprir a regra do Vue de nome de componente com duas palavras.
- `OPS-34` · implementada — O workflow `web` do GitHub Actions roda ESLint, Prettier (`format:check`) e Vitest no projeto inteiro, em PR e em push para a `main`. Ele só dispara quando `web/**` ou o próprio workflow mudam. Um único `npm ci` atende os três passos, que ficam separados no log. A versão do Node vem do `web/.nvmrc`, o mesmo arquivo para local e CI. (`.github/workflows/web.yml`)
- `OPS-35` · implementada — O check do CI é informativo: o repositório é privado no plano Free, que não permite proteção de branch, então o merge não fica bloqueado por ele.
- `OPS-46` · implementada — O gate do Go usa só o que vem com a linguagem: `gofmt` formata os `.go` staged e `go vet` acha erros comuns. O workflow `api` roda os dois e o `go test ./...` com um Postgres de serviço, só quando `api/**` muda. Ficou de fora o golangci-lint: mais regras e mais configuração do que cabe no prazo. (`api/.lintstagedrc.mjs`, `.github/workflows/api.yml`)
- `OPS-59` · implementada — O sqlc roda por `go run` com versão fixa, como o `migrate` no pipeline, e o código gerado vai para o git. Quem lê o repositório vê o Go gerado sem instalar nada, e o CI roda `sqlc diff` para ele não ficar velho. (`.github/workflows/api.yml`)

## Git

- `GIT-01` · implementada — Conventional Commits (`feat(web):`, `feat(api):`, `docs:`).
- `GIT-02` · implementada — Uma branch por funcionalidade, com PR para a `main`. Sem Gitflow completo: seria cerimônia demais para um teste.
