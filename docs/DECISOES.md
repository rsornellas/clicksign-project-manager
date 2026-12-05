# Decisões técnicas

## Stack

- **Nuxt 4 sem SSR.** A vaga pede Vue e/ou Nuxt, e o Nuxt cobre os dois. Não tem SEO envolvido, então gerei como SPA estática. ([ADR 0001](./adr/0001-stack.md))
- **Rails 8 API em vez de Go.** O Rails já traz validação, migrations e upload prontos. Em Go eu teria que montar tudo isso na mão, sem experiência com a linguagem. ([ADR 0001](./adr/0001-stack.md))
- **Pinia** para o estado da listagem (filtros e ordenação). O termo da busca fica na URL.
- **Tailwind v4.** Os tokens do Figma ficam todos no `@theme` do `main.css` e viram classes direto.
- **Zod** no formulário. Um schema só valida e gera o tipo TypeScript. A validação de verdade continua na API.
- **Fontes via `@nuxt/fonts`.** Servidas pelo próprio app, sem chamada ao Google no navegador.

## Processo

- Spec-driven development: entrevista, spec, tickets, TDD e revisão (detalhes no README).
- A spec guarda escopo e critérios de aceite. Este arquivo continua sendo o log curto do porquê de cada decisão.
- As specs ficam em `docs/specs/`, versionadas, e não em `.scratch/`, para quem avalia o teste conseguir ler.

## API

- Busca, filtro e ordenação ficam no backend: `GET /projects?q=&favorite=&sort=`.
- A busca é só pelo nome, sem diferenciar maiúsculas, e começa com 3 caracteres.
- "Iniciados mais recentemente" ordena pela data de início, da mais nova para a mais antiga.
- "Próximos da finalização" ordena pela data final mais próxima; projetos já encerrados vão para o fim.
- O total no título conta todos os projetos, independente do filtro.
- Favoritar usa o próprio `PATCH /projects/:id`, sem rota extra.
- Remover apaga de vez. O modal de confirmação já protege contra engano.
- Sem paginação, porque o teste não pede.
- Capas sobem para o S3 via Active Storage. Localmente roda com MinIO, então não precisa de conta na AWS.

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
- O select de ordenação é feito à mão, porque o Figma desenha a lista aberta com um estilo que o `<select>` nativo não permite. Ele segue o padrão de combobox do APG, com setas, Home/End, Enter e Esc.
- O Figma não desenha opção ativa nem hover no select. A opção ativa ganha o fundo `background`, para quem usa o teclado ver onde está. A opção selecionada não tem marcação, como no Figma.
- Cada opção do select tem os 54px medidos no Figma. Com a borda de 1px em cima e embaixo, a lista fica com 164px em vez de 162px. Preferi manter a medida das opções e aceitar os 2px.
- O toggle "Apenas Favoritos" ligado usa a cor `accent`, como no Figma. A transição de 150ms é minha.
- Com o filtro ligado e nenhum favorito, aparece "Nenhum projeto encontrado". O Figma não desenha esse estado.
- O contador "(9)" conta todos os projetos, mesmo com o filtro ligado, como no Figma.
- A capa padrão é o PNG 2x exportado do Figma, porque a imagem dele é bitmap.
- A edição fica em `/projects/:id/edit`. Se o id não existe no store, a página volta para a listagem sem mensagem. Como os dados ainda estão só em memória, isso acontece em todo F5. Com a API, o 404 segue o mesmo caminho.
- O formulário sai de `new.vue` para um `ProjectForm`, usado na criação e na edição. Ele recebe os valores iniciais e emite os dados validados. As páginas só cuidam do título e da action do store.
- Na edição o botão segue a regra da criação: habilitado sempre que o formulário está válido, mesmo sem nada alterado, como no Figma.
- Na edição, a capa atual aparece como prévia. Ao salvar, a capa pode ficar como está, ser removida (o card volta para a capa padrão) ou ser trocada. A URL temporária antiga é liberada quando a capa muda.
- Depois de salvar a edição, o usuário volta para a listagem, mesmo que tenha vindo da busca. Igual à criação.
- Os três pontos do card abrem um menu. No Figma ele tem "Editar" e "Remover", mas por enquanto só tem "Editar". "Remover" entra junto com o modal de remoção, para não aparecer um botão que não faz nada.
- O menu segue o padrão menu button do APG: setas, Home/End, Enter ativa, Esc fecha e devolve o foco aos três pontos. Fecha também ao clicar fora. O item ativo ganha o fundo `background`, como no select, porque o Figma não desenha hover.
- Só um menu fica aberto por vez. Ele fica fora do `overflow-hidden` da capa para não ser cortado e aparece por cima do card de baixo. Qual card está com o menu aberto fica num composable de módulo, não no store de projetos, porque é estado de interface e não dado do projeto. A chave é a instância do card, não o id do projeto, porque o mesmo projeto pode aparecer em mais de um card (listagem e busca). O menu fecha quando o card sai da tela, para não reaparecer aberto ao voltar da edição.
- O menu vem no `ProjectCard`, então também funciona nos cards do resultado da busca.
- O menu fecha quando o foco sai dele, do mesmo jeito que o select de ordenação. O foco vai de fato para o item (padrão menu do APG), em vez de usar `aria-activedescendant` como o select, porque os itens são links e botões que já ativam com Enter.
- O menu tem 240px, raio de 8px e a sombra padrão, com a seta de 16×12 do Figma sob os três pontos. Cada item tem 52px de altura, para o fundo de hover e de foco cobrir a linha inteira.
- Editar não muda o id nem o favorito. A posição na listagem pode mudar, porque a ordenação é recalculada.
- A tab do navegador mostra "Gestor de projetos", definido em `app.head` no `nuxt.config.ts`. O favicon é um SVG só com o símbolo do logo, porque o texto do logo fica ilegível em 16px. O `favicon.ico` padrão do Nuxt saiu.

## Testes, infra e deploy

- RSpec na API, Vitest e Cypress no front, rodando no GitHub Actions.
- O schema do formulário de projeto tem teste no Vitest (`npm test`). O Cypress entra quando a API existir.
- Testes de componente usam `@nuxt/test-utils` com `@vue/test-utils` e `happy-dom`. Toda feature é feita com TDD, então eu precisava montar páginas e componentes no Vitest. Os arquivos `*.nuxt.test.ts` rodam no ambiente Nuxt, e o resto continua em node.
- Os testes ficam no nível mais alto possível. As páginas são montadas pela rota com o store real, e o `ProjectForm` é testado através delas, sem teste isolado. Antes de extrair o formulário da criação, um teste trava o comportamento atual da página.
- Nos testes do ambiente Nuxt, `URL.createObjectURL` e `URL.revokeObjectURL` são simulados. A implementação do Node não aceita o `File` do `happy-dom`, e o que importa no teste é a prévia aparecer, não a URL em si.
- docker-compose sobe só Postgres e MinIO. Rails e Nuxt rodam direto na máquina.
- Deploy: API no Render, front na Vercel, imagens no S3.

## Git

- Conventional Commits (`feat(web):`, `feat(api):`, `docs:`).
- Uma branch por funcionalidade, com PR para a `main`. Sem Gitflow completo: seria cerimônia demais para um teste.
