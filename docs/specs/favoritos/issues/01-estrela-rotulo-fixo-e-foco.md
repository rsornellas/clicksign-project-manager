# 01: Estrela com rótulo fixo e foco visível

**What to build:** na listagem, a estrela de cada card se apresenta como "Favoritar <nome do Projeto>" e mostra se o Projeto é Favorito só pelo estado pressionado. O rótulo não muda ao favoritar. Clique, Enter e Espaço alternam o Favorito, o ícone fica preenchido ou vazado, e um anel de foco aparece quando a estrela recebe foco pelo teclado.

**Blocked by:** None (can start immediately).

**Status:** ready-for-human

- [x] Teste montando `/` com o store real e Projetos criados pelas actions do store, achando a estrela pelo papel de botão e pelo nome "Favoritar <nome>".
- [x] Clicar na estrela de um Projeto não Favorito deixa `aria-pressed` verdadeiro; clicar de novo volta para falso.
- [x] O nome acessível continua "Favoritar <nome>" nos dois estados.
- [x] Com dois cards, cada estrela tem o nome do seu Projeto e alternar uma não muda a outra.
- [x] Enter e Espaço com foco na estrela alternam o Favorito.
- [x] O ícone fica preenchido num Favorito e vazado nos outros.
- [x] A estrela mostra anel de foco só com `focus-visible`, sem hover. Verificado no navegador, sem teste automatizado.
- [x] Testes do store que já cobrem `toggleFavorite` continuam verdes.
