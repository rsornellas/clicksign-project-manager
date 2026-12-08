# 0002 — Backend em Go no lugar de Rails

- **Status:** aceita
- **Data:** 2026-12-06
- **Substitui:** a parte de backend da [0001](./0001-stack.md). O front em Nuxt SPA continua valendo.

## Contexto

A 0001 descartou Go porque ele deixa a estrutura inteira por conta do projeto, enquanto o Rails entregava validação, migrations e upload por convenção.

Duas coisas mudaram antes da API começar:

- O teste avalia a construção da API e a documentação das decisões. Em Go, cada peça (roteador, validação, transação, SQL) é uma decisão escrita no código e registrada, sem convenção escondida. O que a 0001 via como custo passa a ser o que o teste quer ver.
- Pessoas que trabalharam na empresa contaram que o Ruby está no legado e o investimento novo é em serviços Go.

## Decisão

A API vai ser em Go, com SQL explícito, sem ORM. As bibliotecas e o layout de pacotes ficam para as próximas decisões.

## Consequências

- O fluxo fica escrito no código: onde valida, onde abre transação, qual SQL roda. Consigo ler e defender linha a linha, sem depender de convenção escondida.
- A paginação por cursor, com chave de ordenação calculada, é SQL de qualquer forma. Sem ORM ela fica visível e testável.
- Deploy mais simples: um binário numa imagem pequena, pouca memória e partida rápida, o que importa no plano gratuito do Render.
- Perco o que o Rails dava pronto: Active Storage, migrations e validação. O upload da Capa, as migrations e o formato de erro viram decisões minhas.
- Mais código para revisar num prazo curto. Compenso cortando escopo onde não pesa na avaliação.
