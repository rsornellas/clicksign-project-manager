<script setup lang="ts">
import type { ProjectChanges } from '~/schemas/project'

useHead({ title: 'Editar projeto' })
definePageMeta({ search: false })

const route = useRoute()
const store = useProjectsStore()
const id = Number(route.params.id)
const project = store.find(id)

if (!project) await navigateTo('/', { replace: true })

async function save(changes: ProjectChanges) {
  store.update(id, changes)
  await navigateTo('/')
}
</script>

<template>
  <div v-if="project" class="pb-[60px]">
    <PageHeading title="Editar projeto" />

    <section class="mx-10 mt-[33px] rounded-md border border-border py-[52px]">
      <ProjectForm :project="project" @submit="save" />
    </section>
  </div>
</template>
