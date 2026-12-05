# 03: Editar nome, Cliente e datas pela URL

**What to build:** o usuário abre `/projects/:id/edit`, encontra o formulário preenchido com o Projeto, altera nome, Cliente ou datas, salva e volta para a listagem com o Projeto atualizado. A Capa atual aparece como prévia e, se o usuário não mexer nela, é mantida.

**Blocked by:** 02 (Extrair `ProjectForm` da criação).

**Status:** ready-for-agent

- [ ] `ProjectForm` aceita valores iniciais (nome, Cliente, datas e URL da Capa atual) e emite a Capa em três estados: `undefined` mantém, `null` remove e `File` troca.
- [ ] Store: a busca por id retorna o Projeto, ou `undefined` se ele não existir.
- [ ] Store: `update(id, input)` troca nome, Cliente e datas, e mantém `id`, `favorite` e a Capa quando ela vem `undefined`.
- [ ] Store: `update` com id inexistente não altera nada.
- [ ] Store: depois do `update`, `visible` reflete a nova ordem da ordenação atual.
- [ ] A página mostra "Voltar", o título "Editar projeto" e a aba "Editar projeto", sem a lupa no topo.
- [ ] O formulário vem preenchido com os dados do Projeto, e a Capa atual aparece como prévia quando existe.
- [ ] O botão "Salvar projeto" vem habilitado e fica desabilitado enquanto algum campo estiver inválido. O erro aparece só depois do blur.
- [ ] Salvar, com ou sem alterações, atualiza o Projeto e navega para `/`.
- [ ] Um id inexistente (inclusive depois de F5) navega para `/` com `replace`, sem mensagem.
- [ ] O Favorito do Projeto não muda ao editar.
