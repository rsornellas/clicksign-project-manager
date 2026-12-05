<script setup lang="ts">
defineProps<{ title: string }>()
</script>

<template>
  <nav class="mt-[67px] ml-[45px]">
    <NuxtLink to="/" class="flex w-fit items-center gap-2 text-body leading-none text-primary">
      <IconArrowLeft />
      Voltar
    </NuxtLink>
    <h1 class="mt-[19px] text-heading leading-8 text-title">{{ title }}</h1>
  </nav>
</template>
