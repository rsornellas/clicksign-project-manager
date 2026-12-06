<script setup lang="ts">
useHead({ title: 'Projetos' })

const store = useProjectsStore()
</script>

<template>
  <div class="flex flex-1 flex-col">
    <EmptyProjects v-if="!store.items.length" />

    <template v-else>
      <ProjectsToolbar />

      <ProjectGrid :projects="store.visible" />
    </template>
  </div>
</template>
