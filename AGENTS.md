# AGENTS.md

Gestor de Projetos, teste técnico da Clicksign. CRUD de Projetos com busca, favoritos, ordenação e Capa.

- `web/`: Nuxt 4 SPA com Pinia, Zod e Tailwind. Completo.
- `api/`: Go, em construção. Já tem o esqueleto (`/health`, configuração, logs, CORS); o desenho completo está em `ARQUITETURA.md`.

## Ordem de leitura

1. `ARQUITETURA.md`: estado atual, decisões estruturais e a tabela "requisito do teste → prova".
2. `docs/DECISOES.md`: todas as decisões. Cada linha tem um id (`API-02`) e um status:
   - `implementada`: está no código;
   - `parcial`: parte está no código;
   - `decidida`: ainda não está no código;
   - `evolução`: fora do prazo;
   - `risco`: problema conhecido e aceito.

   Uma decisão `decidida` sem código correspondente não é inconsistência: é o plano.
3. `docs/specs/<funcionalidade>/spec.md`: escopo e critérios de aceite. Os tickets ficam em `issues/`.
4. `docs/adr/`: decisões difíceis de reverter.
5. `GLOSSARY.md`: termos do domínio (Projeto, Capa, Favorito, Remoção).

## Comandos

- `cd web && npm test`
- `cd web && npm run lint`
- `cd web && npm run format:check`
- `docker compose -f api/compose.yaml up -d --wait` (Postgres e S3 locais)
- `cd api && go test ./...`
- `cd api && go vet ./...`
- `cd api && gofmt -l .`

## Regras para quem altera o código

As regras de implementação estão em `CLAUDE.md`: TDD, sem comentários no código, o Figma prevalece e toda mudança vai em branch com PR.
