# 09: Capa ao criar um Projeto

**What to build:** o usuário escolhe uma Capa .jpg ou .png de até 5 MB ao criar um Projeto, e ela aparece no card, também depois do F5. Um arquivo que não é imagem de verdade ou que passa de 5 MB é recusado. Se algo falhar no meio, nenhum card aparece com Capa quebrada.

**Blocked by:** 02, 03.

**Status:** ready-for-agent

- [ ] Teste HTTP: `POST /uploads` devolve um POST pré-assinado, com chave `uploads/<uuid>`, limite de 5 MB e tipo PNG ou JPEG (`API-31`, `API-35`).
- [ ] Teste HTTP, com `storage` falso: o `POST /projects` com `cover_key` recusa chave fora do formato, arquivo inexistente, arquivo grande, assinatura que não é PNG nem JPEG e chave já usada, cada um com o seu `code` (`API-34`).
- [ ] Teste HTTP: com uma Capa válida, ela vai de `uploads/` para `covers/` e o Projeto volta com `cover_url` pré-assinado. Sem Capa, `cover_url` é `null` (`API-36`, `API-40`).
- [ ] Teste pela costura de falha: o banco falha depois de mover a Capa, e a Capa é apagada.
- [ ] Terraform: bucket das Capas privado, com Block Public Access, CORS para o front e lifecycle que apaga `uploads/` depois de 1 dia. A role do Lambda acessa só esse bucket.
- [ ] Front: ao criar com Capa, primeiro o upload direto ao S3, depois o Projeto com a `cover_key`. Os erros de Capa aparecem no campo da Capa.
- [ ] Verificado no ar: criar um Projeto com Capa pela URL pública e ver a imagem depois do F5.
- [ ] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
