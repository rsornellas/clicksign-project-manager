# 02: Filtro de Favoritos na listagem

**What to build:** o usuário liga "Apenas Favoritos" e a listagem mostra só os Favoritos; desliga e volta a ver todos. Desfavoritar com o filtro ligado tira o card na hora, a lista vazia mostra "Nenhum projeto encontrado", o contador segue contando todos os Projetos e o filtro sobrevive à navegação dentro do app.

**Blocked by:** 01 (Estrela com rótulo fixo e foco visível).

**Status:** ready-for-human

O comportamento já existe. Os testes são de caracterização: cada um é visto falhando com o código quebrado de propósito antes de ser aceito.

- [ ] Teste montando `/` com o store real, ligando o filtro pelo switch "Apenas Favoritos" e conferindo os nomes dos cards na grade.
- [ ] Ligar o switch mostra só os Favoritos; desligar mostra todos de novo.
- [ ] Clicar no texto "Apenas Favoritos" também alterna o filtro.
- [ ] Enter e Espaço com foco no switch alternam o filtro.
- [ ] O switch tem papel `switch`, nome "Apenas Favoritos" e `aria-checked` acompanhando o estado.
- [ ] Com o filtro ligado, desfavoritar pela estrela tira o card da grade.
- [ ] Com o filtro ligado e nenhum Favorito, aparece "Nenhum projeto encontrado".
- [ ] Com o filtro ligado, o contador ao lado de "Projetos" mostra o total de Projetos, não só os Favoritos.
- [ ] Ir para "Novo projeto" e voltar mantém o filtro ligado e a lista filtrada.
- [ ] Ordenação com o filtro ligado, Projeto criado sem Favorito e edição que mantém o Favorito já têm teste; não são duplicados.
