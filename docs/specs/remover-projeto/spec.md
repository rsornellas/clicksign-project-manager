# Remover projeto

Status: ready-for-agent
Figma: frames "Remover Projeto - Desktop", "Menu Opções Aberto - Lista - Desktop"

## Problem Statement

O usuário não tem como se livrar de um Projeto que não quer mais. O menu de três pontos do card só tem "Editar", embora o Figma mostre "Remover", e um Projeto criado por engano fica na listagem para sempre. Como a Remoção não pode ser desfeita, apagar com um clique só também seria perigoso.

## Solution

O menu de três pontos do card ganha "Remover". Ele abre um modal de confirmação, igual ao Figma, que mostra o nome do Projeto e avisa que a Remoção é definitiva. "Confirmar" apaga o Projeto. "Cancelar", Esc ou clique fora fecham o modal sem apagar nada. O modal e os cards da grade animam com `motion-v`, respeitando a preferência de movimento reduzido.

## User Stories

1. Como usuário, quero ver "Remover" no menu de três pontos do card, abaixo de "Editar", com o ícone de lixeira, para reconhecer a ação.
2. Como usuário, quero o mesmo "Remover" nos cards do resultado da busca, para remover um Projeto que acabei de encontrar.
3. Como usuário de teclado, quero chegar a "Remover" pelas setas, Home e End, como em "Editar", e ativá-lo com Enter.
4. Como usuário, quero que clicar em "Remover" feche o menu e abra o modal de confirmação, para nunca ver os dois ao mesmo tempo.
5. Como usuário, quero ver no modal a lixeira no círculo do topo, o título "Remover projeto", o divisor e o texto "Essa ação removerá definitivamente o projeto:", como no Figma.
6. Como usuário, quero ver o nome do Projeto em destaque no modal, para ter certeza de qual vou remover.
7. Como usuário, quero ver o nome longo inteiro no modal, quebrando linha, em vez de cortado como no card.
8. Como usuário, quero os botões "Cancelar" (contorno) e "Confirmar" (preenchido), como no Figma.
9. Como usuário, quero que o fundo escureça e a página por trás não responda enquanto o modal está aberto.
10. Como usuário de teclado, quero que o foco abra em "Cancelar", para um Enter sem pensar não apagar nada.
11. Como usuário de teclado, quero que o Tab circule só dentro do modal enquanto ele está aberto.
12. Como leitor de tela, quero que o modal seja anunciado como alerta, com o título "Remover projeto" e o texto com o nome do Projeto.
13. Como usuário, quero que "Cancelar" feche o modal sem remover nada.
14. Como usuário de teclado, quero que Esc feche o modal sem remover nada.
15. Como usuário, quero que clicar no fundo escuro feche o modal sem remover nada.
16. Como usuário de teclado, quero que, ao cancelar, o foco volte aos três pontos do card de onde vim, com o menu fechado.
17. Como usuário, quero que "Confirmar" remova o Projeto de vez e feche o modal.
18. Como usuário, quero ver o card sumir da grade e o contador do título diminuir logo depois de confirmar.
19. Como usuário de teclado, quero que, depois de remover, o foco vá para o título da página, já que o card de onde vim não existe mais.
20. Como usuário, quero que remover não mostre mensagem extra, como no Figma.
21. Como usuário, quero que, removendo o último Projeto, a listagem volte ao estado vazio "Nenhum projeto".
22. Como usuário, quero que, removendo o último resultado da busca, apareça "Nenhum projeto encontrado" e eu continue na tela de resultado.
23. Como usuário, quero que remover um Favorito com o filtro "Apenas Favoritos" ligado tire o card da lista filtrada.
24. Como usuário, quero que remover um Projeto não mude nenhum outro Projeto nem a ordenação e o filtro escolhidos.
25. Como usuário, quero que o modal apareça com o fundo fazendo fade e a caixa fazendo fade com um leve crescimento, e saia do mesmo jeito ao contrário.
26. Como usuário, quero que o modal e o card animem a saída juntos ao confirmar.
27. Como usuário, quero que os cards da grade animem ao entrar, sair e mudar de lugar, inclusive ao criar, favoritar com o filtro ligado e mudar a ordenação.
28. Como usuário com movimento reduzido no sistema, quero que as animações fiquem só no fade, sem crescimento nem cards deslizando.
29. Como usuário, quero que editar, favoritar, buscar e criar continuem funcionando como antes.

## Implementation Decisions

- **Lib de animação.** `motion-v`, registrado pelo módulo `motion-v/nuxt`, que importa os componentes sozinho. Um `MotionConfig` com `reducedMotion="user"` envolve a aplicação: com movimento reduzido, transform e layout param e o fade continua.
- **Store de projetos ganha `remove(id)`.** Tira o Projeto de `items` e revoga a URL temporária da Capa, se houver. Um id inexistente não altera nada. A listagem, o contador, o filtro e a busca derivam de `items`, então refletem a Remoção sozinhos.
- **Estado do modal num composable de módulo**, no mesmo padrão do menu do card: guarda o Projeto pendente e o elemento que deve receber o foco de volta ao cancelar. Expõe pedir a Remoção de um Projeto, cancelar e confirmar. Não vai no store de projetos, porque é estado de interface.
- **Um modal só, no layout.** Um componente de modal de Remoção renderizado uma vez no layout padrão, lendo o composable.
- **`<dialog>` nativo com `role="alertdialog"`.** Aberto com `showModal()`, que prende o foco e deixa o fundo inerte. `aria-labelledby` aponta para o título e `aria-describedby` para o texto com o nome. O foco inicial vai para "Cancelar".
- **Saída animada.** O `close()` nativo tira o modal da tela na hora, então o `<dialog>` fica montado e o fundo e a caixa ficam dentro de um `AnimatePresence`, condicionados ao Projeto pendente. Cancelar, Confirmar e clique no fundo limpam o pendente. A saída anima e, ao terminar, o `close()` roda e o foco é restaurado. O Esc cai no evento `cancel`, que tem o padrão cancelado e segue o mesmo caminho. O `::backdrop` fica transparente e o fundo escuro é um elemento animado em tela cheia.
- **Animação do modal.** Fundo: fade de 0 até a opacidade do Figma. Caixa: fade com scale de 0.95 para 1. 150ms, `ease-out` na entrada e `ease-in` na saída.
- **Confirmar remove na hora.** O Projeto sai do store no clique, e o modal e o card animam a saída em paralelo.
- **Foco depois de remover** vai para o `h1` da página atual ("Projetos", "Nenhum projeto" ou "Resultado da busca"), que fica focável por script (`tabindex="-1"`).
- **Grade animada.** A `ProjectGrid` usa `AnimatePresence` com itens `motion` e animação de layout: os cards entram e saem com fade e scale e deslizam para a nova posição em 150ms. Vale para listagem e busca, e para qualquer mudança da lista.
- **Menu do card.** Ganha o item "Remover" com `IconTrash` em `primary`, no mesmo estilo de "Editar". Ativá-lo fecha o menu e pede a Remoção do Projeto do card, guardando os três pontos como destino do foco.
- **Visual do modal** segue o frame "Remover Projeto - Desktop": medidas, cores, raio, sombra, divisor e botões medidos no Dev Mode na hora de implementar. A lixeira do círculo usa o `IconTrash` em branco.
- **Sem animação** no menu do card.

## Testing Decisions

- **Bom teste:** exercita o que o usuário vê e faz (clicar, teclar, ler texto, onde está o foco) ou a API pública do store. Não depende de refs, nomes de função ou classes CSS sem significado.
- **Seam único de interface:** o `app.vue` inteiro (layout + página) montado nas rotas `/` e `/busca?q=`, com o store real. Montar só a página, como nos testes atuais, deixaria o modal de fora.
- **Cenários na listagem:** "Remover" no menu; o modal com título, texto e nome; foco inicial em "Cancelar"; Cancelar, Esc e clique no fundo fechando sem remover e devolvendo o foco aos três pontos; Confirmar removendo, atualizando o contador e levando o foco ao título; último Projeto levando ao estado vazio; Favorito removido com o filtro ligado.
- **Cenários na busca:** remover um resultado; último resultado mostrando "Nenhum projeto encontrado" sem sair da rota.
- **Store (node):** `remove` tira o Projeto da lista, revoga a URL da Capa (com `revokeObjectURL` espiado), não chama a revogação sem Capa e ignora id inexistente.
- **Animação nos testes:** o primeiro ticket verifica se o `AnimatePresence` conclui a saída no happy-dom. Se não concluir, um helper de teste monta a aplicação com transições zeradas, sem mudar o código de produção. A animação em si não é testada.
- **Prior art:** os testes do menu do card na grade (`mountSuspended`, `attachTo: document.body`), os testes das páginas de criação e edição (Pinia novo por teste, `URL.createObjectURL` espiado) e os testes do store.
- **Sem teste isolado** do componente de modal nem do composable: são cobertos pelo seam do app.

## Out of Scope

- Desfazer a Remoção, lixeira ou exclusão lógica.
- Toast ou mensagem de sucesso.
- Remover vários Projetos de uma vez.
- Remover pela página de edição.
- Animação no menu do card, no select de ordenação ou na busca do topo.
- Persistência e `DELETE /projects/:id`: os dados continuam só em memória até a API.
- Cypress/e2e.

## Further Notes

- Fecha a divergência registrada na spec de edição: o menu passa a ter "Editar" e "Remover", como no Figma.
- Todas as decisões estão registradas, com o porquê, em `docs/DECISOES.md`.
