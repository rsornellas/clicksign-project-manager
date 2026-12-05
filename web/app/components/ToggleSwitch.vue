<script setup lang="ts">
const checked = defineModel<boolean>({ required: true })
</script>

<template>
  <button
    type="button"
    role="switch"
    :aria-checked="checked"
    class="relative h-6 w-12 shrink-0 rounded-lg"
    :class="checked ? 'bg-accent' : 'bg-toggle-off'"
    @click="checked = !checked"
  >
    <span
      class="absolute top-1.5 size-3 rounded-full bg-white transition-[left] duration-150"
      :class="checked ? 'left-[30px]' : 'left-1.5'"
    />
  </button>
</template>
