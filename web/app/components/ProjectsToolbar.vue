<script setup lang="ts">
const store = useProjectsStore()
</script>

<template>
  <div class="mx-[42px] mt-[60px] flex h-10 items-center justify-between">
    <h1 tabindex="-1" class="outline-none text-heading text-title">
      Projetos
      <span class="ml-2 text-[17px] leading-none font-normal text-primary"
        >({{ store.items.length }})</span
      >
    </h1>

    <div class="flex items-center gap-8">
      <label class="flex cursor-pointer items-center gap-2 text-body text-ink-alt">
        <ToggleSwitch v-model="store.favoritesOnly" />
        Apenas Favoritos
      </label>

      <SortSelect v-model="store.sort" />

      <NuxtLink
        to="/projects/new"
        class="flex h-10 w-[184px] items-center gap-2 rounded-pill bg-primary pl-6 text-base leading-6 text-white"
      >
        <IconPlusCircle />
        Novo projeto
      </NuxtLink>
    </div>
  </div>
</template>
