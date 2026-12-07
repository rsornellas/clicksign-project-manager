<script setup lang="ts">
import type { ProjectChanges } from '~/schemas/project'

useHead({ title: 'Novo projeto' })
definePageMeta({ search: false })

const store = useProjectsStore()

async function create(project: ProjectChanges) {
  await store.create({ ...project, cover: project.cover ?? undefined })
  await navigateTo('/')
}
</script>

<template>
  <div class="pb-[60px]">
    <PageHeading title="Novo projeto" />

    <section class="mx-10 mt-[33px] rounded-md border border-border py-[52px]">
      <ProjectForm :save="create" />
    </section>
  </div>
</template>
