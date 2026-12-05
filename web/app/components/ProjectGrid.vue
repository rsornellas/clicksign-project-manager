<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import type { Project } from '~/stores/projects'

defineProps<{ projects: Project[]; highlight?: string }>()

const hidden = { opacity: 0, scale: 0.95 }
const shown = { opacity: 1, scale: 1 }
const transition = { duration: 0.15 }
</script>

<template>
  <ul
    v-if="projects.length"
    class="relative mt-[22px] mr-[42px] mb-[60px] ml-10 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-8 gap-y-[34px]"
  >
    <AnimatePresence mode="popLayout">
      <motion.li
        v-for="project in projects"
        :key="project.id"
        layout
        :initial="hidden"
        :animate="shown"
        :exit="hidden"
        :transition="transition"
      >
        <ProjectCard :project="project" :highlight="highlight" />
      </motion.li>
    </AnimatePresence>
  </ul>

  <p v-else class="mt-[60px] text-center text-body text-muted">
    Nenhum projeto encontrado
  </p>
</template>
