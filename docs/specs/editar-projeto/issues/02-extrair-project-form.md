# 02: Extrair `ProjectForm` da criação

**What to build:** o formulário de Projeto vira um componente reutilizável, sem mudar nada que o usuário vê na criação. Esse passo prepara a edição.

**Blocked by:** 01 (Infra de teste de componente + teste da página de criação).

**Status:** ready-for-agent

- [x] O teste da página de criação do 01 continua verde sem alterações.
- [x] `ProjectForm` emite `submit` com os dados validados pelo schema.
- [x] Toque de campos, mensagens, dropzone, prévia e liberação das URLs temporárias ficam dentro do `ProjectForm`.
- [x] A página de criação só monta o `PageHeading`, o `ProjectForm` e chama o store.

## Comments

Valores iniciais e Capa em três estados saíram deste ticket e foram para o 03. Sem a página de edição, nenhum teste exercitaria esse comportamento, e escrever agora seria código especulativo.
