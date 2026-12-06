# Decisões técnicas

## Stack

- **Nuxt 4 sem SSR.** A vaga pede Vue e/ou Nuxt, e o Nuxt cobre os dois. Não tem SEO envolvido, então gerei como SPA estática. ([ADR 0001](./adr/0001-stack.md))
- **API em Go.** Comecei com Rails, mas troquei antes de escrever a API. A IA escreve o código, então o que pesa é eu conseguir explicar cada parte, e em Go o fluxo fica todo escrito, sem convenção escondida. Também é para onde a empresa está levando os serviços novos. ([ADR 0002](./adr/0002-backend-go.md))
- **Pinia** para o estado da listagem (filtros e ordenação). O termo da busca fica na URL.
- **Tailwind v4.** Os tokens do Figma ficam todos no `@theme` do `main.css` e viram classes direto.
- **Zod** no formulário. Um schema só valida e gera o tipo TypeScript. A validação de verdade continua na API.
- **Fontes via `@nuxt/fonts`.** Servidas pelo próprio app, sem chamada ao Google no navegador.

## Processo

- Spec-driven development: entrevista, spec, tickets, TDD e revisão (detalhes no README).
- A spec guarda escopo e critérios de aceite. Este arquivo continua sendo o log curto do porquê de cada decisão.
- As specs ficam em `docs/specs/`, versionadas, e não em `.scratch/`, para quem avalia o teste conseguir ler.
- O CLAUDE.md fica curto, só com regras que valem em toda tarefa. O resto fica nos docs que ele aponta, para não gastar contexto à toa.
- A IA escreve o código. Eu defino a estrutura, decido cada ponto discutindo os trade-offs e reviso o resultado.
- Ticket entregue é ticket com todos os critérios marcados. A linha `Status:` do ticket guarda o rótulo de triagem com que ele foi liberado e não muda depois. Quem marca a entrega da funcionalidade inteira é a spec, com `Status: implementada`.

## API

- Busca, filtro e ordenação ficam no backend: `GET /projects?q=&favorite=&sort=&cursor=`. Isso só faz sentido porque a listagem é paginada. Sem paginação o front já teria tudo e filtraria o próprio array, sem request.
- A paginação é por cursor, não por offset. Com offset, criar ou remover um Projeto enquanto o usuário rola faz um item pular ou repetir entre páginas.
- O cursor é opaco para o front (base64 de um JSON com as chaves do último item). O front só devolve o que recebeu, então mudar a ordenação não quebra o cliente.
- A resposta é `{ data, meta: { total, next_cursor } }`. `next_cursor` vem nulo na última página.
- A ordem alfabética usa uma coluna `name_key`, com o nome sem acento e em minúsculas, indexada. É a mesma regra do front e do highlight. A normalização fica na aplicação, sem a extensão `unaccent` no banco, e o termo da busca passa pela mesma função.
- Em "Próximos da finalização" os ativos vão em ordem crescente e os encerrados em decrescente, o que não cabe numa comparação de tupla. A query calcula um grupo (ativo ou encerrado) e inverte a data dos encerrados, e tudo vira ordem crescente. O cursor guarda grupo, data, `name_key` e id.
- Um Projeto que encerra à meia-noite enquanto o usuário rola muda de grupo no meio da paginação. Aceitei: é raro e o pior caso é ele aparecer de novo no fim.
- O resultado da busca usa o mesmo endpoint e o mesmo cursor, em ordem alfabética.
- Toda request passa por handler, service e store, inclusive o favoritar. Não é por performance, que quem dita é o banco, e sim para o caminho ser sempre o mesmo e as regras do Projeto terem um lugar só. O handler lê e responde HTTP, o service aplica as regras e o store é o único que tem SQL.
- Os pacotes são organizados por assunto, não por camada: `internal/project/` tem `handler.go`, `service.go`, `store.go` e os SQLs. Um assunto novo vira uma pasta nova, sem espalhar arquivos por pastas de camada.
- O que não é de assunto nenhum fica num pacote com o nome do que faz: `internal/storage` para os arquivos no S3 e `internal/apierror` para o formato de erro. Não existe `utils/` nem `common/`.
- A dependência vai num sentido só: `project` usa `storage` e `apierror`, e eles nunca usam `project`. O Go não compila import circular, então essa regra é garantida.
- O `cmd/api/main.go` só monta e liga as peças. As migrations ficam em `api/migrations/`.
- O service depende de uma interface do store, não do Postgres. Trocar o banco mexe só no store, e o service pode ser testado com um store em memória.
- O store usa sqlc: os SQLs ficam em arquivos `.sql` e o código Go é gerado a partir deles e do schema. Uma coluna errada aparece quando o código é gerado, não com a API rodando. Não uso ORM porque esconderia o SQL, que é o que a ADR 0002 quis deixar à vista.
- Cada ordenação é uma query separada no sqlc, porque cada uma tem uma chave de cursor diferente. O filtro de favoritos é opcional dentro da mesma query.
- As linhas `-- name:` do sqlc têm cara de comentário, mas são instrução para o gerador, não explicação. A regra de não comentar o código continua valendo.
- Migrations com golang-migrate: um arquivo `.up.sql` e um `.down.sql` por mudança, só SQL. O sqlc lê a pasta de migrations como schema, então o banco tem uma fonte da verdade só.
- No deploy, as migrations rodam num passo antes da API nova subir. Se alguma falhar, a versão nova não sobe e a antiga continua no ar.
- Como a API antiga ainda roda depois da migration, toda migration precisa funcionar com o código antigo. Renomear ou remover coluna vira duas etapas: primeiro cria a nova, depois de um deploy apaga a antiga (expand/contract).
- Status de erro: 400 para JSON que não dá para ler, 404 para Projeto que não existe, 422 para regra quebrada e 500 sem detalhe interno na resposta. O detalhe vai só para o log.
- O 422 traz uma lista de `{ field, code, message }`. O `code` é o contrato estável, para um cliente que quer o próprio texto ou outro idioma. O `message` é o texto padrão, para quem não quer traduzir nada. Assim nenhum cliente precisa escrever frase para funcionar, e um código desconhecido cai na mensagem.
- A validação tem três portas: formato no handler, regra de negócio no service (data final não antes da inicial) e constraint no banco como rede de segurança.
- A busca é só pelo nome, sem diferenciar maiúsculas, e começa com 3 caracteres.
- "Iniciados mais recentemente" ordena pela data de início, da mais nova para a mais antiga.
- "Próximos da finalização" ordena pela data final mais próxima; projetos já encerrados vão para o fim.
- O total no título conta todos os projetos, independente do filtro.
- Favoritar usa o próprio `PATCH /projects/:id`, sem rota extra.
- Remover apaga de vez. O modal de confirmação já protege contra engano.
- Capas ficam no S3. Localmente roda com MinIO, então não precisa de conta na AWS.
- A Capa sobe junto com o formulário, pela API. São imagens de até 5 MB, então passar pela API não pesa, e ela consegue conferir o tipo real pelos primeiros bytes do arquivo, sem confiar no tipo que o navegador declara.
- Com arquivos grandes, como PDFs de 100 MB, eu iria de URL pré-assinada: o navegador manda direto ao S3 e a API não carrega o arquivo. Aí a conferência vira assíncrona: o S3 avisa numa fila, um worker valida e marca como pronto, e uma regra do bucket apaga o que nunca foi confirmado.
- Banco e S3 não têm transação em comum. Por isso a imagem vai primeiro para o S3, com um nome UUID, e o Projeto é gravado no banco por último, porque é o banco que deixa o Projeto visível na listagem. Se o banco falhar, a API apaga a imagem e devolve o erro.
- Se a API morrer entre os dois passos, sobra uma imagem órfã que ninguém vê. O comando `api reconcile` apaga as imagens sem Projeto com mais de 1 hora. A margem existe para não apagar a imagem de um Projeto que ainda está sendo salvo. Ele roda na mão e fica para o fim, se sobrar tempo.
- Gravar o Projeto antes e a imagem depois deixaria um card com Capa quebrada se o S3 falhasse. Evitar isso exigiria um status pendente e um job para os Projetos presos nele.
- A UI otimista (mostrar o card antes da API responder, com a prévia local) ficou de fora pelo prazo.

## Front

- O histórico das 5 últimas buscas fica no `localStorage`. É preferência do usuário, não precisa ir para a API.
- Código sem comentários. O contexto fica aqui.
- O logo é um SVG só, com o texto já convertido em path. Assim não preciso carregar a Encode Sans Expanded 400 só pra ele.
- A busca dispara no Enter, a partir de 3 caracteres, e leva para `/busca?q=termo`. Enter com o campo vazio volta para a listagem.
- O Figma não desenha como fechar a busca, então fecha com Esc ou clicando fora.
- O "Pressione ENTER" está oculto no Figma. Usei como dica, que aparece quando o termo já tem 3 caracteres.
- A busca preenchida usa o mesmo raio de 16px da aberta, porque o Figma não define raio para ela.
- "Novo projeto" é um link para `/projects/new`, porque leva a outra página. A rota entra junto com o formulário.
- O layout não tem largura máxima. Cada página define o próprio espaçamento, como no Figma.
- O Figma vale sobre qualquer decisão minha. Onde ele não desenha algo, reaproveito um padrão que ele já tem.
- A página de criação esconde a lupa com `definePageMeta({ search: false })`. O Topbar lê isso da rota, porque o layout renderiza o Topbar sem props.
- O Figma não é consistente no raio dos inputs: na criação, os de texto têm 8px e os de data 4px; na edição, a data tem 8px; na tela de validações, tudo tem 4px. Padronizei em 4px, o valor da tela de validações, que é a única que mostra todos os campos juntos. Assim o input não muda de forma quando entra em erro.
- Nome exige duas palavras e cliente exige uma, como dizem as mensagens do Figma. Palavra é o que sobra ao separar o texto por qualquer espaço em branco.
- Datas no passado são válidas, porque a listagem ordena projetos já encerrados. A data final precisa ser igual ou posterior à inicial, e o erro aparece nela. O exemplo do Figma com as duas datas em 01/01/2000 é só ilustração do estado de erro.
- As datas são comparadas como texto `YYYY-MM-DD`, sem `new Date`, para o fuso não deslocar um dia.
- O erro de cada campo aparece depois que o usuário sai dele. O botão fica desabilitado até o formulário ficar válido.
- O Figma não desenha o foco dos inputs. Uso a borda `primary`, a mesma cor da busca aberta, para quem navega pelo teclado ver onde está. Em erro, a borda continua vermelha.
- O input de data é o nativo do navegador. O ícone do navegador fica transparente por cima do ícone do Figma, e o "dd/mm/aaaa" fica escondido enquanto o campo está vazio e sem foco, porque o Figma mostra o campo vazio.
- A capa aceita .jpg e .png de até 5 MB, por seleção ou arrastando o arquivo. O limite e a mensagem de erro são decisões minhas: o Figma não desenha esse estado, então usei o mesmo estilo dos outros erros.
- Com a capa escolhida, a imagem substitui a dropzone e só tem o botão de remover, como no Figma. Para trocar, o usuário remove e escolhe outra.
- Os ícones usam o path exportado do Figma dentro de componentes Vue, com `fill="currentColor"` no lugar da máscara. Assim a cor vem da classe e não fica presa no `#717171`.
- O tracejado da dropzone usa `border-dashed`. Não é idêntico ao "2, 2" do Figma, mas a diferença quase não aparece.
- A API entra só depois de todas as telas do front. Até lá, criar, listar, editar, favoritar e remover passam pelas actions do store Pinia de projetos. Na hora de ligar a API, só o store muda. Os dados ficam só em memória e somem ao recarregar a página. Não uso `localStorage` porque a capa teria que virar base64 e o espaço é limitado.
- No store, o id vem de um contador e o projeto nasce não favorito. A capa ganha uma URL temporária com `URL.createObjectURL` para o card mostrar. Com a API, essa URL vira a do S3. Liberar essas URLs entra junto com remover projeto.
- O "Voltar" sai sem pedir confirmação, porque o Figma não tem esse modal.
- A grade usa colunas de no mínimo 300px que esticam para ocupar a linha. A margem é de 40px à esquerda e 42px à direita, como no frame de 1940px do Figma, e assim a grade termina alinhada com a toolbar. Em 1940px dá exatamente as 5 colunas de 346px do Figma. Em telas menores a grade perde colunas sem deixar vazio à direita, e a capa mantém a proporção 346×231. Abaixo de 300px, a data por extenso não caberia no card.
- A capa padrão exportada do Figma vinha com a estrela e o menu embutidos na imagem. Apaguei os dois do PNG, porque em cards menores que 346px eles apareciam duplicados.
- No Figma, o primeiro card tem a estrela e o menu cerca de 2px mais baixos que os outros oito. Segui os oito, com o menu a 17px da base da capa.
- O espaço entre as linhas de cards é de 34px, e entre as colunas é de 32px. O bloco de cards do Figma tem 894px de altura, e duas linhas de 430px só fecham essa conta com 34px entre elas.
- A margem abaixo da última linha de cards é de 60px, a mesma entre a topbar e a toolbar. O Figma não define esse espaço.
- Nome e cliente longos cortam com reticências, e o texto inteiro aparece no `title`. O Figma não mostra esse caso.
- As datas do card aparecem por extenso ("01 de setembro de 2024") com `Intl` em UTC, para o fuso não puxar a data um dia para trás.
- A busca não filtra a listagem, porque no Figma ela leva para a tela "Resultado da busca". A listagem só aplica o filtro de favoritos e a ordenação.
- "Resultado da busca" é uma rota própria (`/busca?q=`). O termo fica na URL, então F5 e o voltar do navegador mantêm o resultado. Termo com menos de 3 caracteres na URL volta para a listagem.
- O resultado compara só o nome, sem diferenciar maiúsculas nem acentos, e vem em ordem alfabética. A tela não tem filtro nem ordenação, como no Figma.
- O trecho que bate com a busca aparece com fundo `accent` e texto branco, como no Figma. Para os acentos não desalinharem o destaque, a comparação troca cada caractere pela letra sem acento, mantendo as posições do texto.
- Sem resultado, aparece "Nenhum projeto encontrado", o mesmo texto da listagem. O Figma não desenha esse estado.
- "Voltar" + título viraram o componente `PageHeading`, usado no novo projeto e no resultado da busca, que têm a mesma posição no Figma. A grade de cards virou `ProjectGrid`, usada na listagem e no resultado.
- Empate na ordenação desempata pelo nome, com a regra da ordem alfabética, e depois pelo id, do mais antigo para o mais novo. A mesma cadeia vale nos três critérios, para a ordem não depender da inserção e virar um `ORDER BY` direto na API.
- O desempate pela ordem de criação não tem teste que falhe sem ele: no store em memória os Projetos já ficam em ordem de id e o `sort` é estável. A regra fica explícita para valer igual quando a ordem vier da API.
- Em "Próximos da finalização", os encerrados ficam no fim, do encerrado mais recentemente para o mais antigo. O que acabou ontem importa mais que o de um ano atrás.
- Projeto com data final igual a hoje ainda não está encerrado. O último dia ainda é de trabalho.
- A ordenação fica só no Pinia: sobrevive à navegação e volta para alfabética no F5. O teste não pede persistência.
- O select de ordenação é feito à mão, porque o Figma desenha a lista aberta com um estilo que o `<select>` nativo não permite. Ele segue o padrão de combobox do APG, com setas, Home/End, Enter e Esc.
- O Figma não desenha opção ativa nem hover no select. A opção ativa ganha o fundo `background`, para quem usa o teclado ver onde está. A opção selecionada não tem marcação, como no Figma.
- Cada opção do select tem os 54px medidos no Figma. Com a borda de 1px em cima e embaixo, a lista fica com 164px em vez de 162px. Preferi manter a medida das opções e aceitar os 2px.
- O toggle "Apenas Favoritos" ligado usa a cor `accent`, como no Figma. A transição de 150ms é minha.
- Com o filtro ligado e nenhum favorito, aparece "Nenhum projeto encontrado". O Figma não desenha esse estado.
- O contador "(9)" conta todos os projetos, mesmo com o filtro ligado, como no Figma.
- O Filtro de Favoritos fica só no Pinia, como a Ordenação: sobrevive à navegação e desliga no F5. Na URL fica só a Busca.
- Desfavoritar com o filtro ligado tira o card da grade na hora, com a animação de saída, como na Remoção.
- No resultado da Busca a estrela funciona, mas não tem Filtro de Favoritos, como no Figma. Desfavoritar ali não tira o card.
- A estrela tem rótulo fixo "Favoritar <nome do Projeto>" e o estado só em `aria-pressed`. Trocar o rótulo junto com o estado faz o leitor de tela anunciar "Desfavoritar, pressionado", e sem o nome os cards ficam iguais para quem não vê.
- O Figma não desenha hover nem foco na estrela. Ela ganha anel de foco só no teclado (`focus-visible`) e fica sem hover. O anel é duplo, branco por dentro e `primary` por fora, para aparecer sobre Capa clara ou escura: na Capa padrão, que é roxa, quem aparece é o branco.
- Enter e Espaço na estrela e no switch "Apenas Favoritos" vêm do `<button>` nativo. Não têm teste automatizado, porque o happy-dom não transforma tecla em clique; foram conferidos no navegador.
- Os testes do Filtro de Favoritos conferem a lista filtrada, e não só o `aria-checked` do switch. Sem o `v-model`, o `defineModel` do `ToggleSwitch` guarda o estado sozinho: o switch aparece ligado e a lista não filtra.
- Favoritar e o Filtro de Favoritos já funcionavam antes da spec própria. Os testes desse comportamento são de caracterização: nascem verdes, então cada um é visto falhando com o código quebrado de propósito antes de ser aceito, para provar que testa alguma coisa.
- A capa padrão é o PNG 2x exportado do Figma, porque a imagem dele é bitmap.
- A edição fica em `/projects/:id/edit`. Se o id não existe no store, a página volta para a listagem sem mensagem. Como os dados ainda estão só em memória, isso acontece em todo F5. Com a API, o 404 segue o mesmo caminho.
- O formulário sai de `new.vue` para um `ProjectForm`, usado na criação e na edição. Ele recebe os valores iniciais e emite os dados validados. As páginas só cuidam do título e da action do store.
- Na edição, a capa atual aparece como prévia e pode ficar como está, ser removida ou ser trocada. O formulário envia a capa em três estados: `undefined` mantém, `null` remove e `File` troca.
- Os três pontos do card abrem um menu com "Editar" e "Remover", como no Figma. Os itens são separados por uma linha de 1px na cor `background`.
- Só um menu de card fica aberto por vez. Qual está aberto fica num composable de módulo, não no store de projetos, porque é estado de interface e não dado do projeto. A chave é a instância do card, não o id, porque o mesmo projeto pode aparecer em mais de um card.
- "Remover" entra no menu de três pontos do card, abaixo de "Editar", com o ícone de lixeira. Vale na listagem e no resultado da busca, porque os dois usam o mesmo card.
- O modal de remoção segue o frame "Remover Projeto - Desktop" do Figma. É um `<dialog>` nativo aberto com `showModal()`, que já prende o foco e deixa o fundo inerte.
- Existe um modal só, renderizado no layout. O Projeto a remover fica num composable de módulo, como o menu do card, porque é estado de interface e não dado do projeto.
- Cancelar, Esc e clique no fundo fecham o modal sem remover. O Figma não desenha um X, então não tem.
- Ao cancelar, o foco volta para os três pontos do card. Ao remover, o card some e o foco vai para o título da página.
- Depois de remover não aparece mensagem: o card some e o contador atualiza. O Figma não desenha toast.
- Removendo o último Projeto, a listagem volta ao estado vazio. No resultado da busca, aparece "Nenhum projeto encontrado" e a página continua lá.
- No store, remover tira o Projeto da lista e libera a URL temporária da capa com `URL.revokeObjectURL`.
- O modal abre com o foco em "Cancelar", a ação que não apaga nada, como recomenda o padrão de `alertdialog` do APG. Um Enter sem pensar não remove o Projeto.
- O modal usa `role="alertdialog"`, com o título como rótulo e o texto com o nome do Projeto como descrição, para o leitor de tela anunciar o que vai ser removido.
- No modal, o nome longo quebra em várias linhas em vez de cortar, porque é a confirmação do que vai sumir de vez.
- A lixeira do modal e do item "Remover" usa o `IconTrash`, com a cor vinda da classe.
- Clicar em "Remover" fecha o menu do card antes de abrir o modal.
- A remoção é testada montando o `app.vue` inteiro nas rotas `/` e `/busca`, com o store real, mais o `remove` do store. Montar só a página, como nos outros testes, deixaria o modal de fora, porque ele fica no layout. O modal não tem teste isolado.
- O helper que monta o app nos testes desliga os stubs de `<Transition>` e `<TransitionGroup>` do `@vue/test-utils`, porque o `AnimatePresence` é feito sobre eles e, com o stub, a saída nunca termina. Ele também liga `MotionGlobalConfig.skipAnimations`, para a saída terminar na hora e o happy-dom não reclamar de animação cancelada. O código da aplicação não muda por causa dos testes.
- As animações usam `motion-v` (Motion para Vue), registrado pelo módulo `motion-v/nuxt`. Daria para fazer com CSS e `<TransitionGroup>`, mas preferi uma lib: a saída do `<dialog>` em CSS não anima no Firefox, e a mesma API cobre modal e grade.
- O `motion-v` aumentou o JavaScript do cliente de 361 kB para 518 kB (de 127 kB para 178 kB com gzip). Aceitei o custo pela animação de saída e de layout, que em CSS puro não funcionaria em todos os navegadores.
- O modal anima na entrada e na saída: o fundo faz fade e a caixa faz fade com scale de 0.95 para 1. Dura 150ms, como o toggle de favoritos, com `ease-out` entrando e `ease-in` saindo. O Figma não define animação.
- Com `prefers-reduced-motion`, o `MotionConfig` com `reducedMotion="user"` corta scale e reposicionamento e mantém só o fade.
- Os cards da grade animam ao entrar, sair e mudar de lugar, em 150ms. Vale para remover, criar, favoritar com o filtro ligado e mudar a ordenação, na listagem e na busca, porque todos passam pela `ProjectGrid`.
- O menu do card continua sem animação, porque fica fora do escopo da remoção.
- O `close()` do `<dialog>` tira o modal da tela na hora, sem esperar a animação de saída. Por isso o `<dialog>` fica montado, e o fundo e a caixa ficam dentro de um `AnimatePresence`. Cancelar, Confirmar e o clique no fundo limpam o Projeto pendente, a saída anima e só no fim o `close()` roda e o foco volta. O Esc cai no evento `cancel`, que tem o padrão cancelado e passa pelo mesmo caminho. O `::backdrop` fica transparente e o fundo escuro é um elemento animado.
- Ao confirmar, o Projeto sai do store na hora. O modal e o card animam a saída juntos.
- O texto do modal fica numa coluna de 366px, como no Figma, e o nome do Projeto quebra linha dentro dela. O botão "Confirmar" ocupa o resto da linha depois do "Cancelar" de 226px, o que dá os 260px do Figma.
- O fundo do modal tem `backdrop-blur` de 10px sobre a cor `overlay`, como o "Background blur" do Figma.
- O foco vai para "Cancelar" de forma explícita depois do `showModal()`, sem depender do foco automático do navegador.
- Os títulos das páginas têm `tabindex="-1"` para receber o foco depois da Remoção. Como o foco vem por script, o contorno fica escondido.
- O fundo escuro do modal é `aria-hidden`, porque só serve para fechar com o clique. Quem usa teclado fecha com Esc ou "Cancelar".
- O helper que monta o app nos testes desmonta cada app ao fim do teste com `enableAutoUnmount` e limpa o Projeto pendente. Sem isso, os apps de testes anteriores ficavam no `document` e respondiam ao mesmo estado de remoção.
- A grade usa `AnimatePresence` no modo `popLayout`: o card que sai deixa o fluxo na hora, e os outros deslizam para o lugar enquanto ele some. Por isso a lista tem `position: relative`.
- Os cards também animam a entrada ao abrir a página. Desligar isso tiraria a animação do Projeto recém-criado, porque a listagem é montada de novo depois de salvar.
- Quando a grade fica vazia, o último card anima a saída e só depois aparece "Nenhum projeto encontrado". Vale na busca e com o filtro de favoritos. Na listagem, ao remover o último Projeto, a página troca para o estado vazio na hora: esperar a animação ali faria o foco ir para o título "Projetos" e se perder quando a página trocasse.
- A animação de entrada e saída fica em `utils/motion.ts`, usada pelo modal e pela grade.
- Se o usuário aperta Esc duas vezes seguidas, o Chrome fecha o `<dialog>` na segunda sem deixar a página impedir, e a saída do modal é cortada. É uma proteção do navegador contra páginas que prendem o usuário, então não tem como evitar. O fechamento e o foco continuam certos.
- A tab do navegador mostra "Gestor de projetos", definido em `app.head` no `nuxt.config.ts`. O favicon é um SVG só com o símbolo do logo, porque o texto do logo fica ilegível em 16px. O `favicon.ico` padrão do Nuxt saiu.
- A listagem carrega as próximas páginas com scroll infinito, porque o Figma não desenha paginação e assim o layout fica igual. Pelo prazo, voltar da edição não restaura a posição da rolagem.

## Testes, infra e deploy

- Vitest e Cypress no front, rodando no GitHub Actions.
- Na API, a maioria dos testes faz uma request HTTP de verdade contra um Postgres de verdade. O risco maior está no SQL (cursor, chave calculada, filtro opcional), e um store falso não roda SQL: o teste passaria com o SQL errado.
- Teste de unidade com dublês só em dois casos: funções puras com muitos casos (normalização do nome, ida e volta do cursor) e caminhos de falha, como o store falhar e a imagem precisar ser apagada. Dublê serve para simular falha, não para simular SQL.
- Cada regra é testada uma vez só, no nível onde o risco aparece. Testar a mesma regra em dois níveis dobra a manutenção sem dar mais garantia.
- Os testes da API rodam com o mesmo `go test ./...` na máquina e no CI. Rodar a integração só no CI quebraria o ciclo do TDD justo no SQL.
- Nos testes, o `storage` é sempre falso. O S3 não é onde está o risco, e o MinIO só entra rodando a app.
- O schema do formulário de projeto tem teste no Vitest (`npm test`). O Cypress entra quando a API existir.
- Testes de componente usam `@nuxt/test-utils` com `@vue/test-utils` e `happy-dom`. Toda feature é feita com TDD, então eu precisava montar páginas e componentes no Vitest. Os arquivos `*.nuxt.test.ts` rodam no ambiente Nuxt, e o resto continua em node.
- Os testes ficam no nível mais alto possível. As páginas são montadas pela rota com o store real, e o `ProjectForm` é testado através delas, sem teste isolado. Antes de extrair o formulário da criação, um teste trava o comportamento atual da página.
- A configuração vem de variáveis de ambiente: o mesmo binário roda local, no CI e no Render, mudando só os endereços. O `.env` fica fora do git e o `.env.example` sobe só com os nomes.
- Variável obrigatória sem valor faz a API se recusar a ligar, com mensagem dizendo qual falta. Assim o deploy falha e a versão anterior continua no ar, em vez de o usuário descobrir o erro. Só o que é seguro de errar tem valor padrão (porta e nível de log).
- docker-compose sobe só Postgres e MinIO. A API e o Nuxt rodam direto na máquina.
- Deploy: API no Render, front na Vercel, imagens no S3.
- Quality gate local: Husky e lint-staged ficam num `package.json` na raiz do monorepo, porque o gate é do repositório e não só do front. A config do lint-staged fica em `web/`, onde as tarefas rodam. O hook roda `lint-staged --cwd web` porque, com uma config só, o lint-staged roda as tarefas na raiz, e a config do `@nuxt/eslint` resolve os arquivos a partir do diretório atual. Quando a API entrar com a própria config, o `--cwd` sai: com mais de uma config, cada tarefa já roda no diretório da sua.
- ESLint via `@nuxt/eslint`, que já conhece auto-imports, Vue e TS. O Prettier cuida da formatação e o `eslint-config-prettier` desliga as regras de estilo do ESLint, para os dois não brigarem.
- Prettier igual ao estilo que o código já tinha: sem ponto e vírgula, aspas simples, trailing comma e 100 colunas. Os `.md` de `docs/` ficam fora do Prettier.
- O pre-commit roda só o lint-staged. Testes e typecheck rodam no projeto inteiro e deixariam cada commit lento.
- A primeira formatação do código existente vai num commit separado, para não misturar estilo com mudança real.
- As páginas têm um único elemento raiz (`div` com `flex flex-1 flex-col`, para manter o `flex-1` do layout), porque o Nuxt precisa de raiz única para transições de página e `KeepAlive`. O Topbar virou `AppTopbar` para cumprir a regra do Vue de nome de componente com duas palavras.
- O workflow `web` do GitHub Actions roda ESLint, Prettier (`format:check`) e Vitest no projeto inteiro, em PR e em push para a `main`. Ele só dispara quando `web/**` ou o próprio workflow mudam. Um único `npm ci` atende os três passos, que ficam separados no log. A versão do Node vem do `web/.nvmrc`, o mesmo arquivo para local e CI.
- O check do CI é informativo: o repositório é privado no plano Free, que não permite proteção de branch, então o merge não fica bloqueado por ele.

## Git

- Conventional Commits (`feat(web):`, `feat(api):`, `docs:`).
- Uma branch por funcionalidade, com PR para a `main`. Sem Gitflow completo: seria cerimônia demais para um teste.
