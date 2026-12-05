<script setup lang="ts">
useHead({ title: 'Projetos' })

const store = useProjectsStore()
</script>

<template>
  <EmptyProjects v-if="!store.items.length" />

  <template v-else>
    <ProjectsToolbar />

    <ul
      v-if="store.visible.length"
      class="mt-[22px] mr-[42px] mb-[60px] ml-10 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-8 gap-y-[34px]"
    >
      <li v-for="project in store.visible" :key="project.id">
        <ProjectCard :project="project" />
      </li>
    </ul>

    <p v-else class="mt-[60px] text-center text-body text-muted">
      Nenhum projeto encontrado
    </p>
  </template>
</template>
