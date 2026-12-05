# Novo projeto

Status: implementada
Figma: frames "Novo Projeto - Desktop", "Validações Formulário do Projeto - Desktop"

## Problem Statement

O usuário precisa cadastrar um projeto com dados mínimos confiáveis (nome, cliente, período) e, se quiser, uma capa, sem descobrir os erros só depois de enviar.

## Solution

Uma página com formulário de nome, cliente, data de início, data final e capa. Cada campo valida ao perder o foco, o botão só habilita com o formulário válido, e ao salvar o usuário volta para a listagem com o projeto novo.

## User Stories

1. Como usuário, quero acessar o formulário pelo botão "Novo projeto" da listagem ou do estado vazio.
2. Como usuário, quero um "Voltar" que retorna à listagem sem pedir confirmação.
3. Como usuário, quero que o nome exija ao menos duas palavras, com a mensagem do Figma.
4. Como usuário, quero que o cliente exija ao menos uma palavra.
5. Como usuário, quero escolher datas de início e final válidas, e ver "Selecione uma data válida" quando não forem.
6. Como usuário, quero poder cadastrar datas no passado, porque a listagem ordena projetos encerrados.
7. Como usuário, quero ver erro na data final quando ela for anterior à inicial.
8. Como usuário, quero ver o erro de cada campo só depois de sair dele, para não ser interrompido enquanto digito.
9. Como usuário, quero o botão de salvar desabilitado até tudo estar válido.
10. Como usuário, quero escolher a capa clicando ou arrastando um arquivo.
11. Como usuário, quero que a capa aceite só .jpg e .png de até 5 MB, com uma mensagem clara quando não aceitar.
12. Como usuário, quero ver a prévia da capa escolhida e poder removê-la.
13. Como usuário de teclado, quero ver o foco em cada input.
14. Como usuário, quero não ver a busca no topo enquanto crio um projeto, como no Figma.

## Implementation Decisions

- Um schema Zod valida o formulário e gera o tipo de entrada do projeto. A validação definitiva fica na API.
- "Palavra" é o que sobra ao separar o texto por qualquer espaço em branco.
- Datas como texto `YYYY-MM-DD`, comparadas como texto; data inexistente (31/02) é inválida.
- A regra "final ≥ início" só roda quando as duas datas são válidas, e o erro aparece na data final.
- Capa: tipos `image/jpeg` e `image/png`, limite 5 MB. Limite e mensagem são decisão própria (o Figma não desenha).
- Prévia da capa com URL temporária, liberada ao trocar e ao sair da página.
- Salvar chama a action de criação do store (projeto nasce não favorito) e navega para a listagem.
- A página esconde a busca do topo por meta da rota.
- Inputs com raio de 4px, padronizado a partir da tela de validações do Figma.

## Testing Decisions

- Coberto: o schema (palavras, datas reais, ordem das datas, capa) e a criação no store.
- Prior art: testes Vitest do schema de projeto e do store.
- Lacuna: sem teste do componente da página (toque de campos, botão desabilitado, dropzone) nem e2e.

## Out of Scope

- Editar projeto (spec própria; reaproveita schema e campos).
- Confirmação ao sair com alterações.
- Upload real para S3.
