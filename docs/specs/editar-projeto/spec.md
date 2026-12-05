# Editar projeto

Status: ready-for-agent
Figma: frames "Editar Projeto - Desktop", "Menu Opções Aberto - Lista - Desktop"

## Problem Statement

Depois de cadastrar um Projeto, o usuário não tem como corrigir o nome, o Cliente, as datas ou a Capa. Os três pontos do card não fazem nada, e um erro de digitação só sai apagando o Projeto e criando outro (o que hoje também não dá para fazer).

## Solution

Os três pontos do card abrem um menu com "Editar". Ele leva a uma página "Editar projeto" com o mesmo formulário da criação, já preenchido com os dados do Projeto. O usuário altera o que quiser, inclusive mantendo, trocando ou removendo a Capa, e ao salvar volta para a listagem com o Projeto atualizado. O Favorito e a identidade do Projeto não mudam.

## User Stories

1. Como usuário, quero clicar nos três pontos de um card e ver um menu de opções, para agir sobre aquele Projeto.
2. Como usuário, quero ver "Editar" no menu, com o ícone de lápis do Figma, para reconhecer a ação.
3. Como usuário, quero que o menu abra logo abaixo dos três pontos, alinhado à direita, como no Figma.
4. Como usuário, quero que o menu apareça por cima do card de baixo, sem ser cortado pela capa.
5. Como usuário, quero que clicar de novo nos três pontos feche o menu.
6. Como usuário, quero que clicar fora feche o menu, para dispensá-lo sem escolher nada.
7. Como usuário, quero que abrir o menu de outro card feche o anterior, para nunca ver dois menus abertos.
8. Como usuário de teclado, quero abrir o menu com Enter, Espaço ou seta para baixo nos três pontos, com o foco no primeiro item.
9. Como usuário de teclado, quero navegar pelos itens com as setas e ir ao primeiro e ao último com Home e End.
10. Como usuário de teclado, quero ativar o item com Enter.
11. Como usuário de teclado, quero que Esc feche o menu e devolva o foco aos três pontos.
12. Como usuário de teclado, quero ver qual item está ativo, com o fundo `background`, como no select de ordenação.
13. Como leitor de tela, quero que os três pontos anunciem que abrem um menu e se ele está aberto.
14. Como usuário, quero que "Editar" me leve à página de edição daquele Projeto.
15. Como usuário, quero o mesmo menu nos cards do resultado da busca, para editar um Projeto que acabei de encontrar.
16. Como usuário, quero ver o título "Editar projeto" e o "Voltar", na mesma posição da criação.
17. Como usuário, quero que a aba do navegador mostre "Editar projeto".
18. Como usuário, quero não ver a busca no topo enquanto edito, como no Figma.
19. Como usuário, quero encontrar o formulário preenchido com nome, Cliente, data de início e data final do Projeto.
20. Como usuário, quero ver a Capa atual do Projeto como prévia, com o botão de remover.
21. Como usuário, quero ver a área de escolher Capa quando o Projeto não tem Capa.
22. Como usuário, quero as mesmas validações da criação: nome com ao menos duas palavras, Cliente com ao menos uma, datas válidas e data final igual ou posterior à inicial.
23. Como usuário, quero ver o erro de um campo só depois de sair dele, como na criação.
24. Como usuário, quero o botão "Salvar projeto" habilitado assim que a página abre, porque os dados já são válidos.
25. Como usuário, quero que o botão fique desabilitado enquanto algum campo estiver inválido.
26. Como usuário, quero salvar sem alterar nada e voltar para a listagem sem erro.
27. Como usuário, quero que, ao salvar sem mexer na Capa, o Projeto mantenha a Capa atual.
28. Como usuário, quero remover a Capa e salvar, para o card voltar a mostrar a capa padrão.
29. Como usuário, quero remover a Capa, escolher outra (clicando ou arrastando) e salvar, para o card mostrar a nova.
30. Como usuário, quero que a nova Capa siga as regras da criação: .jpg ou .png de até 5 MB, com a mesma mensagem de erro.
31. Como usuário, quero voltar para a listagem depois de salvar, mesmo que tenha vindo do resultado da busca.
32. Como usuário, quero ver o card atualizado na listagem, na posição que a ordenação atual define.
33. Como usuário, quero que editar não mude o Favorito do Projeto.
34. Como usuário, quero que "Voltar" leve à listagem sem salvar e sem pedir confirmação.
35. Como usuário, quero que uma URL de edição de Projeto inexistente (ou depois de recarregar a página, enquanto os dados vivem só em memória) me leve para a listagem, em vez de mostrar um formulário vazio.
36. Como usuário, quero que a criação de Projeto continue funcionando exatamente como antes.

## Implementation Decisions

- **Formulário compartilhado.** O formulário sai da página de criação para um componente `ProjectForm`. Ele recebe valores iniciais (nome, Cliente, datas e a URL da Capa atual, se houver) e emite `submit` com os dados validados pelo schema atual. Toque de campos, mensagens, dropzone, prévia e liberação de URLs temporárias ficam dentro dele. As páginas de criação e edição só montam o `PageHeading`, o `ProjectForm` e chamam o store.
- **Refactor primeiro.** A extração é um passo à parte, que não muda o comportamento da criação e é protegida por um teste da página de criação escrito antes.
- **Capa no submit.** O formulário diz o que fazer com a Capa por um campo de três estados: `undefined` mantém a Capa atual, `null` remove e `File` troca. Na criação, `undefined` e `null` significam "sem Capa".
- **Schema sem mudança.** Mesmas regras de nome, Cliente, datas e Capa.
- **Store de projetos ganha:**
  - leitura de um Projeto por id, retornando `undefined` se não existir;
  - `update(id, input)`, que troca nome, Cliente e datas, aplica a regra de três estados da Capa e mantém `id` e `favorite`. A URL temporária antiga é revogada quando a Capa é removida ou trocada. Um id inexistente não altera nada;
  - a listagem e a busca derivam de `items`, então a nova ordem aparece sozinha.
- **Rota** `/projects/:id/edit`. A página lê o id da rota. Se o Projeto não existe, navega para `/` com `replace`, sem mensagem. Esconde a busca do topo pela mesma meta de rota da criação. O título da aba é "Editar projeto".
- **Depois de salvar**, chama `update` e navega para `/`.
- **Menu do card.** O botão de três pontos do `ProjectCard` vira um menu button do padrão APG (`aria-haspopup="menu"`, `aria-expanded`, itens `role="menuitem"`), com setas, Home/End, Enter, Esc devolvendo o foco e clique fora fechando. Por enquanto só tem "Editar", que navega para a rota de edição. O visual segue o Figma: lápis e texto em `primary`, card branco com sombra, abrindo abaixo dos três pontos, alinhado à direita. O item ativo ganha fundo `background`.
- **Um menu aberto por vez.** O estado de "qual card está com menu aberto" fica compartilhado entre os cards (no store da listagem ou num composable de módulo), não local a cada card.
- **Menu fora do recorte da capa.** O menu é posicionado fora do container com `overflow-hidden` da capa e fica por cima do card seguinte.
- **Raio dos inputs** continua 4px, padronizado na criação, embora o frame de edição mostre 8px nas datas.

## Testing Decisions

- **Bom teste:** exercita o comportamento visível pela interface pública (o que o usuário vê, clica e digita, ou a API pública do store) e não depende de detalhes internos como refs, nomes de funções ou classes CSS que não carregam significado.
- **Infra nova:** `@nuxt/test-utils`, `@vue/test-utils` e `happy-dom`, com `defineVitestConfig` separando os projetos. Arquivos `*.nuxt.test.ts` rodam no ambiente Nuxt (`mountSuspended`, `mockNuxtImport` para `navigateTo`). Os testes atuais continuam em node.
- **Página de criação** (antes do refactor): o botão desabilitado com o formulário vazio, erro depois do blur, o submit criando o Projeto no store e navegando para `/`, e a Capa escolhida aparecendo como prévia e podendo ser removida.
- **Página de edição:** o formulário preenchido com o Projeto, o redirecionamento quando o id não existe, o botão habilitado de início e desabilitado com campo inválido, salvar sem mudanças, remover a Capa, trocar a Capa, Favorito preservado e navegação para `/`.
- **`ProjectCard`:** o menu abre e fecha pelo botão, Esc fecha e devolve o foco, clique fora fecha, setas/Home/End movem o item ativo, abrir outro card fecha o primeiro e "Editar" navega para `/projects/:id/edit`.
- **Store** (node): busca por id, os casos de `update` (campos, os três estados da Capa com `revokeObjectURL` espiado, id e Favorito preservados, id inexistente) e a nova ordem refletida em `visible`.
- **Prior art:** os testes Vitest do store (Pinia com `setActivePinia`, `URL.createObjectURL` espiado) e do schema.
- **Sem teste isolado do `ProjectForm`.** Ele é coberto pelas páginas.

## Out of Scope

- A opção "Remover" no menu e o modal de confirmação de remoção (spec própria, que adiciona o item ao menu).
- Confirmação ao sair com alterações não salvas.
- Desabilitar o botão quando nada mudou.
- Voltar para a página de origem (busca) depois de salvar.
- Persistência: os dados continuam só em memória até a API.
- Upload real da Capa para o S3.
- Cypress/e2e.

## Further Notes

- O Figma mostra "Remover" no menu. A divergência é temporária e termina com a spec de remoção.
- Todas as decisões estão registradas, com o porquê, em `docs/DECISOES.md`.
