<script setup lang="ts">
const props = defineProps<{
  label: string
  id: string
  required?: boolean
  error?: string
}>()

const errorId = computed(() => `${props.id}-error`)
</script>

<template>
  <div class="flex flex-col gap-1">
    <label
      :for="id"
      class="flex items-center gap-2 text-label"
      :class="error ? 'text-danger-strong' : 'text-primary'"
    >
      {{ label }}
      <span
        v-if="required"
        class="text-caption font-normal"
        :class="error ? 'text-danger' : 'text-muted'"
        >(Obrigatório)</span
      >
    </label>

    <div>
      <slot :invalid="!!error" :describedby="error ? errorId : undefined" />
      <p v-if="error" :id="errorId" class="mt-1 text-caption text-danger">{{ error }}</p>
    </div>
  </div>
</template>
