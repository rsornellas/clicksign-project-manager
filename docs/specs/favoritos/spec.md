# Favoritos

Status: implementada
Figma: frames "Todos os Projetos - Lista - Desktop", "Apenas Favoritos - Lista - Desktop"
Base: `docs/specs/listagem/spec.md` (histórias 8 a 10)

## Problem Statement

A estrela do card já marca e desmarca o Favorito, e o switch "Apenas Favoritos" já restringe a listagem. Mas quem usa leitor de tela ouve só "Favoritar" em todos os cards, sem saber de qual Projeto. Num Favorito, ouve "Desfavoritar, pressionado", que soa como o contrário do estado real. Quem navega pelo teclado não vê onde está o foco na estrela. E nada disso é verificado do ponto de vista do usuário: os testes só exercitam o store, então uma regressão na estrela ou no switch passaria despercebida.

## Solution

A estrela passa a ter um rótulo fixo com o nome do Projeto, "Favoritar <nome>", e o estado fica só em "pressionado / não pressionado". Ao receber foco pelo teclado, ela mostra um anel de foco. Por fim, o comportamento de favoritar e do Filtro de Favoritos ganha testes na listagem e no resultado da Busca, feitos como o usuário usa a tela.

## User Stories

1. Como usuário, quero clicar na estrela de um card para marcar o Projeto como Favorito.
2. Como usuário, quero clicar de novo na estrela de um Favorito para desmarcá-lo.
3. Como usuário, quero que a estrela fique preenchida num Favorito e vazada nos outros, para ver o estado de relance.
4. Como usuário de teclado, quero chegar na estrela com Tab e alternar o Favorito com Enter ou Espaço.
5. Como usuário de teclado, quero ver um anel de foco na estrela quando ela recebe o foco pelo teclado, para saber onde estou.
6. Como usuário de mouse, quero que a estrela não mostre anel de foco depois do clique, para o card não ficar com contorno sobrando.
7. Como usuário de leitor de tela, quero ouvir "Favoritar <nome do Projeto>" na estrela, para saber de qual Projeto ela é.
8. Como usuário de leitor de tela, quero ouvir se a estrela está pressionada ou não, para saber se o Projeto é Favorito.
9. Como usuário de leitor de tela, quero que o rótulo da estrela não mude ao favoritar, para o anúncio não contradizer o estado.
10. Como usuário, quero ligar "Apenas Favoritos" para ver só os Projetos marcados como Favorito.
11. Como usuário, quero desligar "Apenas Favoritos" para voltar a ver todos os Projetos.
12. Como usuário, quero clicar no texto "Apenas Favoritos", e não só no switch, para ligar e desligar o filtro.
13. Como usuário de teclado, quero alternar "Apenas Favoritos" com Enter ou Espaço.
14. Como usuário de leitor de tela, quero ouvir "Apenas Favoritos" como um switch ligado ou desligado.
15. Como usuário com o filtro ligado, quero que desfavoritar um Projeto tire o card da grade na hora, porque ele deixou de atender ao filtro.
16. Como usuário com o filtro ligado, quero que um Projeto favoritado no resultado da Busca apareça na lista filtrada quando volto à listagem.
17. Como usuário com o filtro ligado e nenhum Favorito, quero ver "Nenhum projeto encontrado".
18. Como usuário com o filtro ligado, quero que o contador ao lado de "Projetos" continue contando todos os Projetos, como no Figma.
19. Como usuário com o filtro ligado, quero que a Ordenação escolhida continue valendo na lista filtrada.
20. Como usuário, quero que o Filtro de Favoritos continue ligado quando navego para outra página e volto para a listagem.
21. Como usuário, quero que o Filtro de Favoritos volte a ficar desligado ao recarregar a página.
22. Como usuário, quero favoritar e desfavoritar pela estrela no resultado da Busca, como na listagem.
23. Como usuário no resultado da Busca, quero que desfavoritar não tire o card da lista, porque ali não existe Filtro de Favoritos.
24. Como usuário, quero que um Projeto favoritado no resultado da Busca apareça como Favorito na listagem, e o contrário.
25. Como usuário, quero que um Projeto recém-criado nasça sem Favorito.
26. Como usuário, quero que editar um Projeto não mude o Favorito dele.

## Implementation Decisions

- Só o front muda. O contrato da API já está decidido e fica para depois: favoritar usa o `PATCH /projects/:id` e o filtro vira o param `favorite` do `GET /projects`.
- O store de projetos não muda. `toggleFavorite`, `favoritesOnly` e `visible` já atendem às histórias.
- Card do Projeto:
  - O botão da estrela tem nome acessível fixo, "Favoritar <nome do Projeto>". O estado fica só em `aria-pressed`.
  - A estrela ganha um anel de foco só com `focus-visible`, sem hover. O Figma não desenha nenhum dos dois.
- O switch "Apenas Favoritos" não muda: já é um `role="switch"` com `aria-checked` dentro de um `<label>` com o texto.
- O Filtro de Favoritos continua só no Pinia, sem URL nem localStorage, como a Ordenação.
- O resultado da Busca não ganha filtro, como no Figma. Ele usa o mesmo card, então herda a estrela nova sem mudança própria.
- A animação de saída do card ao desfavoritar com o filtro ligado já existe na grade compartilhada e não muda.

## Testing Decisions

- Um bom teste olha o que o usuário vê e faz: acha a estrela pelo papel e pelo nome acessível, clica ou usa o teclado e confere `aria-pressed` e os nomes dos cards na grade. Não olha `favorite`, `visible` nem `favoritesOnly`.
- Seam única: o app montado pela rota (`/` e `/busca?q=...`) com o helper `mountApp`, usando o store real. Os Projetos entram por `create` do store, e um Favorito prévio entra por `toggleFavorite`.
- Casos na listagem:
  - estrela liga e desliga o Favorito, com o nome acessível fixo;
  - estrela pelo teclado;
  - switch filtra e desfiltra, pelo switch e pelo texto do rótulo;
  - desfavoritar com o filtro ligado tira o card;
  - filtro ligado sem Favoritos mostra "Nenhum projeto encontrado";
  - contador conta todos com o filtro ligado;
  - filtro mantido ao navegar para "Novo projeto" e voltar.
- Casos na Busca: a estrela alterna o Favorito sem tirar o card, e o estado aparece na listagem ao voltar.
- O `focus-visible` fica sem teste automatizado, porque o happy-dom não aplica a pseudo-classe. A verificação é visual.
- Prior art: os blocos "Remover projeto" e "Ordenação" do teste do app, que montam a rota com o store populado e interagem por clique e teclado.
- Os testes do store que já cobrem favoritar e o filtro ficam e não são duplicados na página.

## Out of Scope

- Favoritar e filtrar pela API.
- Persistir o Filtro de Favoritos no F5.
- Filtro de Favoritos no resultado da Busca.
- Hover na estrela, desfazer desfavoritar e mensagem de confirmação.
- Mudança visual no switch "Apenas Favoritos".

## Further Notes

- Decisões registradas em `docs/DECISOES.md`, seção Front. O termo "Filtro de Favoritos" foi adicionado ao `GLOSSARY.md`.
- A lacuna "sem teste de componente" da spec `listagem` fica coberta, para a estrela e o switch, pelos testes de página desta spec.
- Os tickets foram liberados como `ready-for-human`, e não `ready-for-agent`, porque o código deste teste é escrito pelo autor.
