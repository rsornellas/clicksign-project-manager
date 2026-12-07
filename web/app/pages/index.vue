<script setup lang="ts">
useHead({ title: 'Projetos' })

const store = useProjectsStore()
await store.load()

const sentinel = useTemplateRef<HTMLElement>('sentinel')
useInfiniteScroll(sentinel, store.loadMore, () => store.items.length)
</script>

<template>
  <div class="flex flex-1 flex-col">
    <p
      v-if="store.status === 'failed'"
      role="alert"
      class="mx-[42px] mt-[60px] text-caption text-danger"
    >
      Não foi possível carregar os projetos.
    </p>

    <EmptyProjects v-else-if="!store.total" />

    <template v-else>
      <ProjectsToolbar />

      <ProjectGrid :projects="store.visible" />

      <div ref="sentinel" aria-hidden="true" />
    </template>
  </div>
</template>
