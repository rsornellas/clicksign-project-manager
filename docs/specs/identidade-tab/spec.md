# Título e ícone da aba do navegador

Status: implementada

## Problem Statement

A aba do navegador mostrava o título e o favicon padrão do Nuxt, sem identificar o produto.

## Solution

A aba mostra "Gestor de projetos" e o símbolo do logo como ícone.

## User Stories

1. Como usuário com várias abas abertas, quero reconhecer a aplicação pelo ícone.
2. Como usuário, quero ler "Gestor de projetos" na aba.

## Implementation Decisions

- Título e ícone definidos no head global da aplicação; o idioma do documento é `pt-BR`.
- Ícone em SVG só com o símbolo do logo, porque o texto do logo fica ilegível em 16px.
- O favicon padrão do Nuxt foi removido para o navegador não usar o antigo.

## Testing Decisions

- Verificado à mão no navegador. Sem teste automatizado: é configuração e arquivo estático.

## Out of Scope

- Títulos por página: hoje cada página define o próprio título e substitui o global. Unificar no formato "Página · Gestor de projetos" fica para uma spec futura, se fizer sentido.
