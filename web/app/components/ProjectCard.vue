<script setup lang="ts">
import type { Project } from '~/stores/projects'
import { highlight as highlightParts } from '~/utils/highlight'

defineProps<{ project: Project; highlight?: string }>()

const store = useProjectsStore()
</script>

<template>
  <article class="w-full min-w-0">
    <div class="relative aspect-[346/231] overflow-hidden rounded-t-xl">
      <img :src="project.coverUrl ?? '/images/cover-placeholder.png'" alt="" class="size-full object-cover">

      <div class="absolute right-4 bottom-[17px] flex items-center gap-6">
        <button
          type="button"
          :aria-pressed="project.favorite"
          :aria-label="project.favorite ? 'Desfavoritar' : 'Favoritar'"
          @click="store.toggleFavorite(project.id)"
        >
          <IconStar :filled="project.favorite" />
        </button>

        <button
          type="button"
          aria-label="Opções do projeto"
          aria-haspopup="menu"
          class="flex size-8 items-center justify-center rounded-full bg-white text-primary shadow-default"
        >
          <IconDots />
        </button>
      </div>
    </div>

    <div class="h-[199px] rounded-b-xl border border-border bg-white px-[23px] pt-6">
      <h2 class="truncate text-card-title text-title" :title="project.name">
        <template v-for="(part, index) in highlightParts(project.name, highlight ?? '')" :key="index">
          <mark v-if="part.match" class="bg-accent text-white">{{ part.text }}</mark>
          <template v-else>{{ part.text }}</template>
        </template>
      </h2>

      <p class="mt-[10px] flex gap-2 text-base leading-5 text-muted">
        <b class="shrink-0">Cliente:</b>
        <span class="truncate" :title="project.client">{{ project.client }}</span>
      </p>

      <hr class="mt-4 border-divider">

      <p class="mt-[15px] flex min-w-0 items-center gap-4 text-base leading-5 text-muted">
        <IconCalendar class="shrink-0" />
        <span class="truncate">{{ formatDate(project.startDate) }}</span>
      </p>

      <p class="mt-4 flex min-w-0 items-center gap-4 text-base leading-5 text-muted">
        <IconCalendarCheck class="shrink-0" />
        <span class="truncate">{{ formatDate(project.endDate) }}</span>
      </p>
    </div>
  </article>
</template>
