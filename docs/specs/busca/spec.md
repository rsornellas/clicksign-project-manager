# Busca de projetos

Status: implementada
Figma: frames "Busca + Histórico Aberto - Desktop" e "Resultado de Busca - Desktop" (node 34-1906)

## Problem Statement

Com muitos projetos, rolar a grade para achar um pelo nome é lento. O usuário quer digitar parte do nome e ver só os projetos correspondentes, e repetir buscas recentes sem redigitar.

## Solution

A lupa do topo abre uma barra de busca. Com 3 ou mais caracteres, Enter leva à tela "Resultado da busca", que mostra os projetos cujo nome contém o termo, com o trecho destacado. A barra guarda as 5 últimas buscas.

## User Stories

1. Como usuário, quero clicar na lupa do topo para abrir a barra de busca com o foco no campo.
2. Como usuário, quero que a busca só dispare com 3 ou mais caracteres, como pede o teste.
3. Como usuário, quero ver a dica "Pressione ENTER" quando o termo já puder ser buscado.
4. Como usuário, quero disparar a busca com Enter.
5. Como usuário, quero fechar a barra com Esc ou clicando fora.
6. Como usuário, quero que Enter com o campo vazio me leve de volta à listagem.
7. Como usuário, quero ver as 5 últimas buscas ao abrir a barra e repetir uma clicando nela.
8. Como usuário, quero remover uma busca do histórico.
9. Como usuário, quero que o histórico continue lá depois de recarregar a página.
10. Como usuário, quero ver a tela "Resultado da busca" com "Voltar" e os projetos encontrados.
11. Como usuário, quero que a busca ignore maiúsculas e acentos ("projeto" acha "Projéto").
12. Como usuário, quero que a busca procure só no nome do projeto.
13. Como usuário, quero ver o trecho encontrado destacado no nome do card.
14. Como usuário, quero os resultados em ordem alfabética.
15. Como usuário, quero ver "Nenhum projeto encontrado" quando nada bater.
16. Como usuário, quero que a barra do topo continue mostrando o termo buscado na tela de resultado.
17. Como usuário, quero recarregar a página ou usar o voltar do navegador sem perder o resultado.
18. Como usuário, quero clicar em "Voltar" para retornar à listagem completa.

## Implementation Decisions

- Resultado é uma rota própria com o termo na query string (`/busca?q=`). A URL é a fonte da verdade do termo; o store não guarda o termo.
- Termo com menos de 3 caracteres na URL redireciona para a listagem.
- O store expõe uma busca por termo: filtra pelo nome com normalização e ordena em ordem alfabética.
- Normalização ("fold"): cada unidade UTF-16 vira a primeira unidade da forma NFD em minúsculas. Remove acento e caixa sem mudar o tamanho do texto, então as posições do destaque batem com o texto original (inclusive com emoji).
- Destaque: o texto é quebrado em partes `{ text, match }`; as partes com `match` usam fundo `accent` e texto branco, como no Figma.
- Histórico: 5 termos no `localStorage`, mais recente primeiro, sem duplicar (comparação sem caixa). É preferência local, não vai para a API.
- Topbar tem três estados: logo com lupa, barra aberta com histórico, barra preenchida (na rota de resultado).
- "Voltar" + título e a grade de cards são componentes compartilhados com outras telas.

## Testing Decisions

- Coberto: normalização e destaque (sem match, termo vazio, início/meio/fim, várias ocorrências, acentos, emoji) e a busca do store (caixa/acento, ignora cliente, ordem alfabética, trim).
- Prior art: testes Vitest do util de destaque e do store.
- Verificado à mão no navegador: navegação por Enter, Voltar, voltar do navegador, termo curto na URL, estado vazio.
- Lacuna: sem teste de componente do Topbar (Enter com menos de 3 caracteres, histórico) nem e2e.

## Out of Scope

- Busca por cliente ou datas.
- Busca no backend (prevista na API como `GET /projects?q=`).
- Filtro e ordenação na tela de resultado (o Figma não tem).
