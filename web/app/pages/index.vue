<script setup lang="ts">
useHead({ title: 'Projetos' })

const store = useProjectsStore()
</script>

<template>
  <EmptyProjects v-if="!store.items.length" />

  <template v-else>
    <ProjectsToolbar />

    <ProjectGrid :projects="store.visible" />
  </template>
</template>
