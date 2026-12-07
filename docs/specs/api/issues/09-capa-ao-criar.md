# 09: Capa ao criar um Projeto

**What to build:** o usuário escolhe uma Capa .jpg ou .png de até 5 MB ao criar um Projeto, e ela aparece no card, também depois do F5. Um arquivo que não é imagem de verdade ou que passa de 5 MB é recusado. Se algo falhar no meio, nenhum card aparece com Capa quebrada.

**Blocked by:** 02, 03.

**Status:** ready-for-agent

- [x] Teste HTTP: `POST /uploads` com `{ content_type }` devolve um POST pré-assinado de 5 minutos, com chave `uploads/<uuid>`, limite de 5 MB e `eq` no tipo. Tipo fora de PNG ou JPEG é 422 `cover_invalid_type` (`API-31`, `API-35`, `API-74`).
- [x] Teste HTTP, com `storage` falso: o `POST /projects` com `cover_key` recusa chave fora do formato, arquivo inexistente, arquivo grande, assinatura que não é PNG nem JPEG e chave já usada, cada um com o seu `code` (`API-34`).
- [x] Teste HTTP: com uma Capa válida, ela vai de `uploads/` para `covers/` e o Projeto volta com `cover_url` pré-assinado. Sem Capa, `cover_url` é `null` (`API-36`, `API-40`).
- [x] Teste HTTP: campos inválidos dão 422 sem tocar no `storage`, e a chave segue utilizável (`API-78`).
- [x] Teste pela costura de falha: o banco falha depois de mover a Capa, e a Capa é apagada. Violação do `UNIQUE` da `cover_key` dá `cover_in_use` e não apaga nada (`API-73`).
- [x] Compose: serviço de uma execução só cria o bucket local e aplica o CORS (`OPS-63`).
- [x] Terraform: bucket das Capas privado, com Block Public Access, CORS para o front e lifecycle que apaga `uploads/` depois de 1 dia. A role do Lambda acessa só esse bucket.
- [x] Front: ao criar com Capa, primeiro o upload direto ao S3, depois o Projeto com a `cover_key`. Os erros de Capa aparecem no campo da Capa.
- [ ] Verificado no ar: criar um Projeto com Capa pela URL pública e ver a imagem depois do F5.
- [x] Status das decisões implementadas atualizado no `docs/DECISOES.md`.
