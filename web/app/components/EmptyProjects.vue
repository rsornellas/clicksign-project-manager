<template>
  <section
    class="mx-[42px] my-[60px] flex flex-1 items-center justify-center rounded-xs bg-surface"
  >
    <div class="flex flex-col items-center text-center">
      <h1 tabindex="-1" class="outline-none text-heading text-title">Nenhum projeto</h1>

      <p class="mt-6 text-body text-muted">
        Clique no botão abaixo para criar o primeiro e gerenciá-lo.
      </p>

      <NuxtLink
        to="/projects/new"
        class="mt-8 flex h-[52px] w-[230px] items-center gap-4 rounded-pill bg-primary pl-8 text-button-lg text-white"
      >
        <IconPlusCircle />
        Novo projeto
      </NuxtLink>
    </div>
  </section>
</template>
