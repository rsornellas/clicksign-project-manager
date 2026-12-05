# 02: Remover Projeto com confirmação

**What to build:** o menu de três pontos do card ganha "Remover". Ele abre o modal de confirmação do Figma, com o nome do Projeto. "Confirmar" faz a Remoção e "Cancelar" fecha sem remover. Vale na listagem e no resultado da busca.

**Blocked by:** 01 (Infra de animação + seam de teste do app).

**Status:** ready-for-agent

- [x] O menu do card tem "Remover" abaixo de "Editar", com o `IconTrash` em `primary`, no mesmo estilo de "Editar".
- [x] Ativar "Remover" fecha o menu e abre o modal.
- [x] O modal é um `<dialog>` aberto com `showModal()`, com `role="alertdialog"`, rotulado pelo título e descrito pelo texto com o nome.
- [x] Visual do frame "Remover Projeto - Desktop": lixeira branca no círculo `primary` sobre o topo, título "Remover projeto", divisor, "Essa ação removerá definitivamente o projeto:", nome em destaque, "Cancelar" com contorno e "Confirmar" preenchido. Medidas conferidas no Dev Mode.
- [x] Nome longo quebra linha no modal, sem reticências.
- [x] Fundo escuro com fade e caixa com fade + scale de 0.95 para 1, em 150ms (`ease-out` na entrada, `ease-in` na saída). O `close()` só roda depois da saída.
- [x] O store ganha `remove(id)`: tira o Projeto da lista e revoga a URL da Capa, se houver. Id inexistente não muda nada. Testado em node.
- [x] "Confirmar" remove o Projeto na hora: o card some e o contador diminui.
- [x] "Cancelar" fecha o modal e o Projeto continua lá.
- [x] Testes pelo seam do app em `/` e em `/busca?q=`.
- [x] A linha de `docs/DECISOES.md` que diz que o menu só tem "Editar" é atualizada.

## Comments

Medidas do frame: caixa de 582px com raio 8px e sombra `default`, 32px de padding nas laterais e embaixo, círculo de 64px com metade para fora, título a 48px do topo, divisor `placeholder` 24px abaixo do título, texto 34px abaixo do divisor numa coluna de 366px, botões de 52px com 32px entre eles. O fundo é `overlay` com blur de 10px. No menu, uma linha de 1px `background` separa os itens.

Conferido no navegador: o menu com os dois itens, o modal com nome longo e a Remoção atualizando o contador.
