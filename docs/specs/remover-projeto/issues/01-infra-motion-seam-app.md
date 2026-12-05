# 01: Infra de animação + seam de teste do app

**What to build:** a aplicação passa a ter `motion-v` disponível, respeitando o movimento reduzido do sistema, e os testes ganham um jeito de montar a aplicação inteira (layout + página) numa rota, com o store real. Para o usuário nada muda.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [x] `motion-v` instalado e registrado pelo módulo `motion-v/nuxt`.
- [x] Um `MotionConfig` com `reducedMotion="user"` envolve a aplicação.
- [x] Helper de teste monta o `app.vue` numa rota, com um Pinia novo por teste.
- [x] Teste pelo helper: em `/`, com Projetos no store, aparecem o título "Projetos", o contador e os cards; sem Projetos, aparece "Nenhum projeto".
- [x] Verificado se o `AnimatePresence` conclui a animação de saída no happy-dom. Se não concluir, o helper monta a aplicação com transições zeradas, sem mudar o código de produção. O resultado fica registrado nos comentários deste ticket.
- [x] Todos os testes existentes continuam verdes.

## Comments

O `@vue/test-utils` troca `<Transition>` e `<TransitionGroup>` por stubs. O `AnimatePresence` do `motion-v` é feito sobre o `TransitionGroup`, então com o stub o elemento sai na hora e o `onExitComplete` nunca dispara. O helper desliga os dois stubs.

Sem stub, a saída roda no happy-dom, mas leva a duração real e o `Element.animate` do happy-dom solta um `AbortError` não tratado. Zerar a duração pelo `MotionConfig` não resolve, porque a `transition` do componente vence. O helper liga `MotionGlobalConfig.skipAnimations`: a saída termina em cerca de 10ms, o `onExitComplete` dispara e o `AbortError` some. Os testes ainda precisam esperar essa conclusão (por exemplo com `vi.waitFor`).

O teste do estado vazio passou de primeira, porque o comportamento já existia. Ele confirma que o helper isola um teste do outro.
