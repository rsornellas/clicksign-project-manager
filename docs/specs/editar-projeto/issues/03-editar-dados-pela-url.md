# 03: Editar nome, Cliente e datas pela URL

**What to build:** o usuário abre `/projects/:id/edit`, encontra o formulário preenchido com o Projeto, altera nome, Cliente ou datas, salva e volta para a listagem com o Projeto atualizado. A Capa atual aparece como prévia e, se o usuário não mexer nela, é mantida.

**Blocked by:** 02 (Extrair `ProjectForm` da criação).

**Status:** ready-for-agent

- [x] `ProjectForm` aceita o Projeto como valor inicial e mostra a Capa atual como prévia.
- [x] Store: a busca por id retorna o Projeto, ou `undefined` se ele não existir.
- [x] Store: `update(id, input)` troca nome, Cliente e datas, e mantém `id`, `favorite` e a Capa quando ela vem `undefined`.
- [x] Store: `update` com id inexistente não altera nada.
- [x] Store: depois do `update`, `visible` reflete a nova ordem da ordenação atual.
- [x] A página mostra "Voltar", o título "Editar projeto" e a aba "Editar projeto", sem a lupa no topo.
- [x] O formulário vem preenchido com os dados do Projeto, e a Capa atual aparece como prévia quando existe.
- [x] O botão "Salvar projeto" vem habilitado e fica desabilitado enquanto algum campo estiver inválido. O erro aparece só depois do blur.
- [x] Salvar, com ou sem alterações, atualiza o Projeto e navega para `/`.
- [x] Um id inexistente (inclusive depois de F5) navega para `/` com `replace`, sem mensagem.
- [x] O Favorito do Projeto não muda ao editar.

## Comments

A Capa em três estados (`null` remove) foi para o 04, que é o ticket que testa remover e trocar. Aqui só ficou o caso `undefined`: sem mexer na Capa, ela é mantida.

O título da aba e a lupa escondida usam a mesma meta da criação e foram conferidos no navegador, sem teste automatizado. O Topbar fica no layout, fora da página montada no teste.
