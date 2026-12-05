<template>
  <section class="mx-[42px] my-[60px] flex flex-1 items-center justify-center rounded-xs bg-surface">
    <div class="flex flex-col items-center text-center">
      <h1 class="text-heading text-title">Nenhum projeto</h1>

      <p class="mt-6 text-body text-muted">
        Clique no botão abaixo para criar o primeiro e gerenciá-lo.
      </p>

      <NuxtLink
        to="/projects/new"
        class="mt-8 flex h-[52px] w-[230px] items-center gap-4 rounded-pill bg-primary pl-8 text-button-lg text-white"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 8v8M8 12h8" />
        </svg>
        Novo projeto
      </NuxtLink>
    </div>
  </section>
</template>
