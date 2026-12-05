# Decisões técnicas

## Stack

- **Nuxt 4 sem SSR.** A vaga pede Vue e/ou Nuxt, e o Nuxt cobre os dois. Não tem SEO envolvido, então gerei como SPA estática. ([ADR 0001](./adr/0001-stack.md))
- **Rails 8 API em vez de Go.** O Rails já traz validação, migrations e upload prontos. Em Go eu teria que montar tudo isso na mão, sem experiência com a linguagem. ([ADR 0001](./adr/0001-stack.md))
- **Pinia** para o estado da listagem (filtros, ordenação, busca).
- **Tailwind v4.** Os tokens do Figma ficam todos no `@theme` do `main.css` e viram classes direto.
- **Zod** no formulário. Um schema só valida e gera o tipo TypeScript. A validação de verdade continua na API.
- **Fontes via `@nuxt/fonts`.** Servidas pelo próprio app, sem chamada ao Google no navegador.

## API

- Busca, filtro e ordenação ficam no backend: `GET /projects?q=&favorite=&sort=`.
- A busca é só pelo nome, sem diferenciar maiúsculas, e começa com 3 caracteres.
- "Iniciados mais recentemente" ordena pela data de início, da mais nova para a mais antiga.
- "Próximos da finalização" ordena pela data final mais próxima; projetos já encerrados vão para o fim.
- O total no título conta todos os projetos, independente do filtro.
- Favoritar usa o próprio `PATCH /projects/:id`, sem rota extra.
- Remover apaga de vez. O modal de confirmação já protege contra engano.
- Sem paginação, porque o teste não pede.
- Capas sobem para o S3 via Active Storage. Localmente roda com MinIO, então não precisa de conta na AWS.

## Front

- O histórico das 5 últimas buscas fica no `localStorage`. É preferência do usuário, não precisa ir para a API.
- Código sem comentários. O contexto fica aqui.
- O logo é um SVG só, com o texto já convertido em path. Assim não preciso carregar a Encode Sans Expanded 400 só pra ele.
- A busca dispara no Enter, a partir de 3 caracteres. Enter com o campo vazio limpa a busca.
- O Figma não desenha como fechar a busca, então fecha com Esc ou clicando fora.
- O "Pressione ENTER" está oculto no Figma. Usei como dica, que aparece quando o termo já tem 3 caracteres.
- A busca preenchida usa o mesmo raio de 16px da aberta, porque o Figma não define raio para ela.
- "Novo projeto" é um link para `/projects/new`, porque leva a outra página. A rota entra junto com o formulário.
- O layout não tem largura máxima. Cada página define o próprio espaçamento, como no Figma.

## Testes, infra e deploy

- RSpec na API, Vitest e Cypress no front, rodando no GitHub Actions.
- docker-compose sobe só Postgres e MinIO. Rails e Nuxt rodam direto na máquina.
- Deploy: API no Render, front na Vercel, imagens no S3.

## Git

- Conventional Commits (`feat(web):`, `feat(api):`, `docs:`).
- Uma branch por funcionalidade, com PR para a `main`. Sem Gitflow completo: seria cerimônia demais para um teste.
