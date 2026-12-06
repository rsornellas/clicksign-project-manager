# 03: Estrela no resultado da Busca

**What to build:** no resultado da Busca, a estrela favorita e desfavorita o Projeto como na listagem, sem tirar o card da lista, porque ali não existe Filtro de Favoritos. O estado vale para o app inteiro: ao voltar para a listagem, o Projeto aparece como Favorito e, com o filtro ligado, entra na lista filtrada.

**Blocked by:** 01 (Estrela com rótulo fixo e foco visível).

**Status:** ready-for-human

O comportamento já existe. Os testes são de caracterização: cada um é visto falhando com o código quebrado de propósito antes de ser aceito.

- [x] Teste montando `/busca?q=...` com o store real e achando a estrela pelo nome "Favoritar <nome>".
- [x] Clicar na estrela alterna `aria-pressed` e o card continua no resultado, favoritado ou não.
- [x] Favoritar na Busca e voltar para `/` mostra a estrela do Projeto pressionada.
- [x] Com o filtro ligado na listagem, favoritar um Projeto na Busca e voltar para `/` o mostra na lista filtrada.
- [x] Desfavoritar na Busca e voltar para `/` com o filtro ligado tira o Projeto da lista filtrada.
