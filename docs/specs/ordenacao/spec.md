# Ordenação da listagem

Status: ready-for-human
Figma: frame "Select Ordenação Aberto - Lista - Desktop"
Base: `docs/specs/listagem/spec.md` (histórias 11 a 14)

## Problem Statement

A listagem já ordena os Projetos por ordem alfabética, pelos iniciados mais recentemente e pelos próximos da finalização. Mas quando dois Projetos empatam no critério (mesmo nome, mesma data de início ou mesma data final), a ordem entre eles depende de quando foram criados, e o usuário vê cards trocando de lugar sem motivo aparente. Além disso, em "Prazo mais próximo" os Projetos encerrados aparecem do mais antigo para o mais recente, então um Projeto encerrado ontem fica atrás de um encerrado há um ano.

## Solution

Toda Ordenação passa a ter uma cadeia de desempate fixa: primeiro o critério escolhido, depois o nome (mesma regra da ordem alfabética) e por fim a ordem de criação. Em "Prazo mais próximo", os Projetos encerrados continuam no fim, mas do encerrado mais recentemente para o mais antigo. Um Projeto cuja data final é hoje ainda não está encerrado.

## User Stories

1. Como usuário, quero a listagem em ordem alfabética por padrão, sem diferenciar maiúsculas nem acentos, para achar um Projeto pelo nome.
2. Como usuário, quero que dois Projetos com o mesmo nome (ignorando maiúsculas e acentos) apareçam na ordem em que foram criados, para a ordem não mudar sozinha.
3. Como usuário, quero ordenar pelos Projetos iniciados mais recentemente, para ver primeiro o que acabou de começar.
4. Como usuário, quero que Projetos com a mesma data de início apareçam em ordem alfabética, para a ordem ser previsível.
5. Como usuário, quero que Projetos com a mesma data de início e o mesmo nome apareçam na ordem em que foram criados.
6. Como usuário, quero ordenar pelos Projetos próximos da data de finalização, para ver primeiro o prazo mais urgente.
7. Como usuário, quero que os Projetos ainda não encerrados venham antes dos encerrados nessa Ordenação, para os encerrados não ocuparem o topo.
8. Como usuário, quero que os Projetos não encerrados venham da data final mais próxima para a mais distante.
9. Como usuário, quero que os Projetos encerrados venham do encerrado mais recentemente para o mais antigo, porque o que acabou ontem me interessa mais que o de um ano atrás.
10. Como usuário, quero que um Projeto com data final igual a hoje conte como não encerrado, porque o último dia ainda é de trabalho.
11. Como usuário, quero que Projetos com a mesma data final apareçam em ordem alfabética, e com o mesmo nome na ordem de criação.
12. Como usuário, quero que a Ordenação escolhida continue valendo com o filtro "Apenas Favoritos" ligado.
13. Como usuário, quero que a Ordenação escolhida continue valendo quando navego para outra página e volto para a listagem.
14. Como usuário, quero que a listagem volte para a ordem alfabética ao recarregar a página.
15. Como usuário, quero que um Projeto criado, editado ou favoritado entre já na posição certa da Ordenação escolhida.

## Implementation Decisions

- Só o front muda. A API e o param `sort` do `GET /projects` ficam para depois.
- A mudança fica nos comparadores de Ordenação do store Pinia de projetos. A interface do store (`sort`, `visible`, `search`) não muda.
- Cadeia de desempate, igual nos três critérios:
  - `alphabetical`: nome (`localeCompare` pt-BR, sensibilidade `base`), depois id crescente.
  - `recent`: data de início decrescente, depois nome, depois id crescente.
  - `ending`: não encerrados antes dos encerrados; entre os não encerrados, data final crescente; entre os encerrados, data final decrescente; depois nome, depois id crescente.
- Encerrado = data final anterior a hoje. As datas continuam comparadas como texto `YYYY-MM-DD`, com "hoje" no fuso local.
- O id faz o papel da ordem de criação, porque é sequencial. Na API, a mesma cadeia vira um `ORDER BY` com nome e id no fim.
- O resultado da busca usa a mesma regra da ordem alfabética, então ganha o desempate pelo id sem mudança própria.
- A Ordenação continua só no Pinia, sem URL nem localStorage.
- O `SortSelect` e os rótulos ("Ordem alfabética", "Iniciados mais recentes", "Prazo mais próximo") não mudam; eles batem com o Figma.

## Testing Decisions

- Um bom teste olha o que o usuário vê: escolhe a opção no select e confere a ordem dos nomes nos cards. Não olha comparador, `visible` nem estado interno.
- Seam única: o app montado pela rota `/` com o helper `mountApp`, usando o store real. Os Projetos entram pelas actions do store (`create`).
- "Hoje" fica fixo com `vi.setSystemTime`, para os casos de encerrado e de data final igual a hoje não dependerem do relógio.
- Casos novos: desempate por nome e por id em cada critério, encerrados em ordem decrescente, data final igual a hoje contando como não encerrado.
- Prior art: os testes de "Remover projeto" no teste do app, que montam `/` com o store populado e interagem pelo teclado e pelo clique.
- Os testes de Ordenação do store que já existem ficam e não são duplicados na página.

## Out of Scope

- Ordenação na API (`GET /projects?sort=`).
- Persistir a Ordenação no F5 (URL ou localStorage).
- Ordenação no resultado da busca, que segue sem select, como no Figma.
- Mudança visual ou de teclado no select de ordenação.

## Further Notes

- Decisões registradas em `docs/DECISOES.md`, seção Front. Termos "Ordenação" e "Projeto encerrado" adicionados ao `GLOSSARY.md`.
- O status é `ready-for-human`, e não `ready-for-agent`, porque o código deste teste é escrito pelo autor.
