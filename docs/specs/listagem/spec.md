# Listagem de projetos

Status: implementada
Figma: frames "Todos os Projetos - Lista - Desktop", "Apenas Favoritos - Lista - Desktop", "Select Ordenação Aberto - Lista - Desktop"

## Problem Statement

Quem gerencia vários projetos precisa ver todos num lugar só, saber quantos são, achar rápido os mais importantes e organizar a lista pelo critério do momento: nome, o que começou por último ou o que está para acabar.

## Solution

A página inicial mostra os projetos em cards, com título e total. Uma toolbar tem o filtro "Apenas Favoritos", o select de ordenação e o botão "Novo projeto". Sem projetos, a página mostra um estado vazio que leva à criação.

## User Stories

1. Como usuário sem projetos, quero ver uma mensagem de "Nenhum projeto" com o botão "Novo projeto", para saber como começar.
2. Como usuário, quero ver o título "Projetos" com o total entre parênteses, para saber quantos projetos tenho.
3. Como usuário, quero que o total conte todos os projetos mesmo com o filtro ligado, como no Figma.
4. Como usuário, quero ver cada projeto num card com capa, nome, cliente, data de início e data final.
5. Como usuário, quero ver as datas por extenso ("01 de setembro de 2024"), para ler sem esforço.
6. Como usuário, quero ver uma capa padrão quando o projeto não tem capa.
7. Como usuário, quero que nome e cliente longos cortem com reticências e mostrem o texto inteiro ao passar o mouse.
8. Como usuário, quero favoritar e desfavoritar um projeto pela estrela do card.
9. Como usuário, quero ligar "Apenas Favoritos" para ver só os favoritos.
10. Como usuário com o filtro ligado e sem favoritos, quero ver "Nenhum projeto encontrado".
11. Como usuário, quero a lista em ordem alfabética por padrão, sem diferenciar maiúsculas nem acentos.
12. Como usuário, quero ordenar pelos projetos iniciados mais recentemente.
13. Como usuário, quero ordenar pelos projetos mais próximos da data final, com os já encerrados no fim.
14. Como usuário de teclado, quero operar o select de ordenação com setas, Home/End, Enter e Esc.
15. Como usuário, quero que a grade se ajuste à largura da tela sem deixar espaço vazio à direita.
16. Como usuário, quero clicar em "Novo projeto" para ir ao formulário de criação.

## Implementation Decisions

- Estado da listagem (projetos, filtro de favoritos, ordenação) no store Pinia de projetos. Os dados ficam em memória até a API existir; ao ligar a API, só o store muda.
- Lista visível = filtro de favoritos aplicado sobre uma cópia, depois ordenação. A lista original não é reordenada.
- Ordenação:
  - `alphabetical`: `localeCompare` pt-BR com sensibilidade `base`.
  - `recent`: data de início decrescente.
  - `ending`: projetos não encerrados primeiro, por data final crescente; encerrados (data final antes de hoje) no fim.
- Datas tratadas como texto `YYYY-MM-DD`, sem `new Date`, para o fuso não deslocar um dia. Formatação por extenso com `Intl` em UTC.
- Select de ordenação feito à mão no padrão combobox do APG, porque o `<select>` nativo não reproduz o visual do Figma.
- Grade com colunas de no mínimo 300px que esticam, margens de 40px/42px. Em 1940px dá as 5 colunas de 346px do Figma.
- Grade de cards é um componente compartilhado com o resultado da busca.
- Menu de opções do card (três pontos) só tem o botão; editar e remover ficam para specs próprias.

## Testing Decisions

- Bons testes verificam comportamento externo do store (o que `visible` devolve), não detalhes internos.
- Coberto: criação no store, favoritar, ordenação nos três critérios, filtro de favoritos, não mutar a lista original, formatação de data.
- Prior art: testes Vitest do store de projetos e do util de data.
- Lacuna: sem teste de componente (toolbar, select, card) nem e2e. Cypress previsto quando a API existir.

## Out of Scope

- Editar e remover projeto, e o menu de opções aberto.
- Paginação.
- Persistência (API e banco).

## Further Notes

Decisões de medida e de estados que o Figma não desenha estão no `docs/DECISOES.md`, seção Front.
