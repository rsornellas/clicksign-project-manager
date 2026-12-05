<script setup lang="ts">
useHead({ title: 'Projetos' })

const store = useProjectsStore()
</script>

<template>
  <EmptyProjects v-if="!store.items.length" />
</template>
