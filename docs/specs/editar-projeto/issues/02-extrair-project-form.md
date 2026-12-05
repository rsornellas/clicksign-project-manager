# 02: Extrair `ProjectForm` da criação

**What to build:** o formulário de Projeto vira um componente reutilizável, sem mudar nada que o usuário vê na criação. Esse passo prepara a edição.

**Blocked by:** 01 (Infra de teste de componente + teste da página de criação).

**Status:** ready-for-agent

- [ ] O teste da página de criação do 01 continua verde sem alterações.
- [ ] `ProjectForm` recebe valores iniciais opcionais (nome, Cliente, data de início, data final e a URL da Capa atual).
- [ ] `ProjectForm` emite `submit` com os dados validados pelo schema e a Capa em três estados: `undefined` mantém, `null` remove e `File` troca.
- [ ] Toque de campos, mensagens, dropzone, prévia e liberação das URLs temporárias ficam dentro do `ProjectForm`.
- [ ] A página de criação só monta o `PageHeading`, o `ProjectForm` e chama o store.
