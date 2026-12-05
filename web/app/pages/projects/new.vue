<script setup lang="ts">
import type { ProjectInput } from '~/schemas/project'

useHead({ title: 'Novo projeto' })
definePageMeta({ search: false })

const store = useProjectsStore()

async function create(project: ProjectInput) {
  store.create(project)
  await navigateTo('/')
}
</script>

<template>
  <div class="pb-[60px]">
    <PageHeading title="Novo projeto" />

    <section class="mx-10 mt-[33px] rounded-md border border-border py-[52px]">
      <ProjectForm @submit="create" />
    </section>
  </div>
</template>
