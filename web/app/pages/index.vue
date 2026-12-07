<script setup lang="ts">
useHead({ title: 'Projetos' })

const store = useProjectsStore()
await store.load()
</script>

<template>
  <div class="flex flex-1 flex-col">
    <p
      v-if="store.status === 'failed'"
      role="alert"
      class="mx-[42px] mt-[60px] text-caption text-danger"
    >
      Não foi possível carregar os projetos.
    </p>

    <EmptyProjects v-else-if="!store.items.length" />

    <template v-else>
      <ProjectsToolbar />

      <ProjectGrid :projects="store.visible" />
    </template>
  </div>
</template>
