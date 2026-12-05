# 04: Trocar ou remover a Capa na edição

**What to build:** na edição, o usuário remove a Capa e salva para voltar à capa padrão, ou remove e escolhe outra para trocar.

**Blocked by:** 03 (Editar nome, Cliente e datas pela URL).

**Status:** ready-for-agent

- [x] `ProjectForm` emite a Capa em três estados: `undefined` mantém, `null` remove e `File` troca. Na edição, remover esconde a prévia da Capa atual.
- [x] Store: `update` com Capa `null` deixa o Projeto sem Capa e revoga a URL temporária antiga.
- [x] Store: `update` com um `File` gera uma nova URL e revoga a antiga.
- [x] Página: remover a Capa e salvar faz o card mostrar a capa padrão na listagem.
- [x] Página: remover, escolher outra Capa (clicando ou arrastando) e salvar faz o card mostrar a nova.
- [x] A nova Capa segue as regras da criação: .jpg ou .png de até 5 MB, com a mesma mensagem de erro.
