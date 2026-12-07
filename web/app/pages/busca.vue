<script setup lang="ts">
useHead({ title: 'Resultado da busca' })

const route = useRoute()
const store = useProjectsStore()
await store.load()

const term = computed(() => String(route.query.q ?? '').trim())
const results = computed(() => store.search(term.value))

watchEffect(() => {
  if (term.value.length < 3) navigateTo('/', { replace: true })
})
</script>

<template>
  <div class="flex flex-1 flex-col">
    <PageHeading title="Resultado da busca" />
    <ProjectGrid :projects="results" :highlight="term" />
  </div>
</template>
