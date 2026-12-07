<script setup lang="ts">
useHead({ title: 'Resultado da busca' })

const route = useRoute()
const store = useProjectsStore()

const term = computed(() => String(route.query.q ?? '').trim())

watchEffect(() => {
  if (!isSearchable(term.value)) navigateTo('/', { replace: true })
})

if (isSearchable(term.value)) await store.search(term.value)

watch(term, (current) => {
  if (isSearchable(current)) store.search(current)
})

const sentinel = useTemplateRef<HTMLElement>('sentinel')
useInfiniteScroll(sentinel, store.loadMoreResults, () => store.results)
</script>

<template>
  <div class="flex flex-1 flex-col">
    <PageHeading title="Resultado da busca" />

    <p
      v-if="store.resultsStatus === 'failed'"
      role="alert"
      class="mx-[42px] mt-[60px] text-caption text-danger"
    >
      Não foi possível carregar os projetos.
    </p>

    <template v-else>
      <ProjectGrid :projects="store.results" :highlight="store.resultsTerm" />

      <div ref="sentinel" aria-hidden="true" />
    </template>
  </div>
</template>
