<script setup lang="ts">
import { AnimatePresence, motion } from 'motion-v'
import type { Project } from '~/stores/projects'
import { enter, hidden, leave, shown } from '~/utils/motion'

const props = defineProps<{ projects: Project[]; highlight?: string }>()

const leaving = ref(false)

watch(
  () => props.projects.length,
  (length, previous) => {
    leaving.value = length === 0 && previous > 0
  },
)
</script>

<template>
  <ul
    v-if="projects.length || leaving"
    class="relative mt-[22px] mr-[42px] mb-[60px] ml-10 grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-x-8 gap-y-[34px]"
  >
    <AnimatePresence mode="popLayout" @exit-complete="leaving = false">
      <motion.li
        v-for="project in projects"
        :key="project.id"
        layout
        :initial="hidden"
        :animate="{ ...shown, transition: enter }"
        :exit="{ ...hidden, transition: leave }"
        :transition="enter"
      >
        <ProjectCard :project="project" :highlight="highlight" />
      </motion.li>
    </AnimatePresence>
  </ul>

  <p v-else class="mt-[60px] text-center text-body text-muted">Nenhum projeto encontrado</p>
</template>
