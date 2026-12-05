<script setup lang="ts">
import type { Project } from '~/stores/projects'

defineProps<{ projects: Project[]; highlight?: string }>()
</script>

<template>
  <ul
    v-if="projects.length"
    class="mt-[22px] mr-[42px] mb-[60px] ml-10 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-8 gap-y-[34px]"
  >
    <li v-for="project in projects" :key="project.id">
      <ProjectCard :project="project" :highlight="highlight" />
    </li>
  </ul>

  <p v-else class="mt-[60px] text-center text-body text-muted">
    Nenhum projeto encontrado
  </p>
</template>
