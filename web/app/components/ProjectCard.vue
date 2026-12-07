<script setup lang="ts">
import type { Project } from '~/stores/projects'
import { highlight as highlightParts } from '~/utils/highlight'

const props = defineProps<{ project: Project; highlight?: string }>()

const store = useProjectsStore()
const removal = useProjectRemoval()
const menu = useProjectMenu()
const menuId = useId()
const failedCover = ref<string>()
const coverSrc = computed(() =>
  props.project.coverUrl && props.project.coverUrl !== failedCover.value
    ? props.project.coverUrl
    : '/images/cover-placeholder.png',
)
const toggle = useTemplateRef<HTMLButtonElement>('toggle')
const menuList = useTemplateRef<HTMLElement>('menuList')
const menuRoot = useTemplateRef<HTMLElement>('menuRoot')

const menuItems = () => [
  ...(menuList.value?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []),
]

async function openMenu(focus: 'first' | 'last') {
  menu.show()
  await nextTick()
  const items = menuItems()
  items[focus === 'first' ? 0 : items.length - 1]?.focus()
}

function closeMenu() {
  menu.close()
  toggle.value?.focus()
}

function requestRemoval() {
  menu.close()
  removal.request(props.project, toggle.value)
}

function onFocusout(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null))
    menu.close()
}

function onPointerdownOutside(event: PointerEvent) {
  if (!menuRoot.value?.contains(event.target as Node)) menu.close()
}

function onToggleKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && menu.open.value) {
    event.preventDefault()
    closeMenu()
    return
  }

  const focus = { Enter: 'first', ' ': 'first', ArrowDown: 'first', ArrowUp: 'last' } as const
  const target = focus[event.key as keyof typeof focus]
  if (!target) return
  event.preventDefault()
  openMenu(target)
}

function onMenuKeydown(event: KeyboardEvent) {
  const items = menuItems()
  const current = items.indexOf(document.activeElement as HTMLElement)
  const focusAt = (index: number) => items[(index + items.length) % items.length]?.focus()

  const actions: Record<string, () => void> = {
    ArrowDown: () => focusAt(current + 1),
    ArrowUp: () => focusAt(current - 1),
    Home: () => focusAt(0),
    End: () => focusAt(items.length - 1),
    Escape: closeMenu,
  }

  const action = actions[event.key]
  if (!action) return
  event.preventDefault()
  action()
}

watch(menu.open, (open) => {
  if (open) document.addEventListener('pointerdown', onPointerdownOutside)
  else document.removeEventListener('pointerdown', onPointerdownOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerdownOutside)
  menu.close()
})
</script>

<template>
  <article class="w-full min-w-0">
    <div class="relative">
      <div class="aspect-[346/231] overflow-hidden rounded-t-xl">
        <img
          :src="coverSrc"
          alt=""
          class="size-full object-cover"
          @error="failedCover = project.coverUrl"
        />
      </div>

      <div class="absolute right-4 bottom-[17px] flex items-center gap-6">
        <button
          type="button"
          :aria-pressed="project.favorite"
          :aria-disabled="store.pending.has(project.id)"
          :aria-label="`Favoritar ${project.name}`"
          class="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-white"
          @click="store.toggleFavorite(project.id)"
        >
          <IconStar :filled="project.favorite" />
        </button>

        <div ref="menuRoot" class="relative" @focusout="onFocusout">
          <button
            ref="toggle"
            type="button"
            aria-label="Opções do projeto"
            aria-haspopup="menu"
            :aria-expanded="menu.open.value"
            :aria-controls="menu.open.value ? menuId : undefined"
            class="flex size-8 items-center justify-center rounded-full bg-white text-primary shadow-default"
            @click="menu.open.value ? menu.close() : menu.show()"
            @keydown="onToggleKeydown"
          >
            <IconDots />
          </button>

          <div v-if="menu.open.value" class="absolute top-full right-[2px] z-10 mt-1 w-60">
            <svg
              width="16"
              height="12"
              viewBox="0 0 16 12"
              class="ml-auto mr-[7px] block text-white"
              aria-hidden="true"
            >
              <path d="M8 0L16 12H0Z" fill="currentColor" />
            </svg>
            <div
              :id="menuId"
              ref="menuList"
              role="menu"
              aria-label="Opções do projeto"
              class="-mt-[5px] divide-y divide-background overflow-hidden rounded-md bg-white shadow-default"
              @keydown="onMenuKeydown"
            >
              <NuxtLink
                :to="`/projects/${project.id}/edit`"
                role="menuitem"
                tabindex="-1"
                class="flex h-[52px] items-center gap-3 px-5 text-base leading-4 text-primary outline-none hover:bg-background focus:bg-background"
              >
                <IconEdit />
                Editar
              </NuxtLink>
              <button
                type="button"
                role="menuitem"
                tabindex="-1"
                class="flex h-[52px] w-full items-center gap-3 px-5 text-base leading-4 text-primary outline-none hover:bg-background focus:bg-background"
                @click="requestRemoval"
              >
                <IconTrash />
                Remover
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="h-[199px] rounded-b-xl border border-border bg-white px-[23px] pt-6">
      <h2 class="truncate text-card-title text-title" :title="project.name">
        <template
          v-for="(part, index) in highlightParts(project.name, highlight ?? '')"
          :key="index"
        >
          <mark v-if="part.match" class="bg-accent text-white">{{ part.text }}</mark>
          <template v-else>{{ part.text }}</template>
        </template>
      </h2>

      <p class="mt-[10px] flex gap-2 text-base leading-5 text-muted">
        <b class="shrink-0">Cliente:</b>
        <span class="truncate" :title="project.client">{{ project.client }}</span>
      </p>

      <hr class="mt-4 border-divider" />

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
