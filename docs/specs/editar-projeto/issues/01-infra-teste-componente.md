# 01: Infra de teste de componente + teste da página de criação

**What to build:** `npm test` passa a montar páginas e componentes Nuxt no Vitest, e um teste trava o comportamento atual da criação de Projeto antes do refactor do formulário.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [x] `@nuxt/test-utils`, `@vue/test-utils` e `happy-dom` instalados como dependências de desenvolvimento.
- [x] Config do Vitest com `defineVitestConfig`: arquivos `*.nuxt.test.ts` rodam no ambiente Nuxt e os testes atuais continuam em node, todos verdes.
- [x] Teste da página de criação: botão "Salvar projeto" desabilitado com o formulário vazio.
- [x] Teste: o erro de um campo inválido aparece só depois do blur.
- [x] Teste: escolher uma Capa válida mostra a prévia, e remover volta para a dropzone.
- [x] Teste: Capa com tipo ou tamanho inválido mostra "Escolha uma imagem .jpg ou .png de até 5 MB".
- [x] Teste: preencher tudo válido e salvar cria o Projeto no store e navega para `/`.
