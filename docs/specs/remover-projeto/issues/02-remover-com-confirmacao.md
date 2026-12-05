# 02: Remover Projeto com confirmação

**What to build:** o menu de três pontos do card ganha "Remover". Ele abre o modal de confirmação do Figma, com o nome do Projeto. "Confirmar" faz a Remoção e "Cancelar" fecha sem remover. Vale na listagem e no resultado da busca.

**Blocked by:** 01 (Infra de animação + seam de teste do app).

**Status:** ready-for-agent

- [ ] O menu do card tem "Remover" abaixo de "Editar", com o `IconTrash` em `primary`, no mesmo estilo de "Editar".
- [ ] Ativar "Remover" fecha o menu e abre o modal.
- [ ] O modal é um `<dialog>` aberto com `showModal()`, com `role="alertdialog"`, rotulado pelo título e descrito pelo texto com o nome.
- [ ] Visual do frame "Remover Projeto - Desktop": lixeira branca no círculo `primary` sobre o topo, título "Remover projeto", divisor, "Essa ação removerá definitivamente o projeto:", nome em destaque, "Cancelar" com contorno e "Confirmar" preenchido. Medidas conferidas no Dev Mode.
- [ ] Nome longo quebra linha no modal, sem reticências.
- [ ] Fundo escuro com fade e caixa com fade + scale de 0.95 para 1, em 150ms (`ease-out` na entrada, `ease-in` na saída). O `close()` só roda depois da saída.
- [ ] O store ganha `remove(id)`: tira o Projeto da lista e revoga a URL da Capa, se houver. Id inexistente não muda nada. Testado em node.
- [ ] "Confirmar" remove o Projeto na hora: o card some e o contador diminui.
- [ ] "Cancelar" fecha o modal e o Projeto continua lá.
- [ ] Testes pelo seam do app em `/` e em `/busca?q=`.
- [ ] A linha de `docs/DECISOES.md` que diz que o menu só tem "Editar" é atualizada.
