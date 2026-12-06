<script setup lang="ts">
const route = useRoute()
const showSearch = computed(() => route.meta.search !== false)
const current = computed(() => (route.path === '/busca' ? String(route.query.q ?? '') : ''))
const { items: history, add: saveSearch, remove: removeSearch } = useSearchHistory()

const open = ref(false)
const draft = ref('')
const input = ref<HTMLInputElement>()

async function openSearch() {
  draft.value = current.value
  open.value = true
  await nextTick()
  input.value?.focus()
}

function close() {
  open.value = false
}

async function submit() {
  const term = draft.value.trim()

  if (!term) {
    close()
    await navigateTo('/')
    return
  }

  if (term.length < 3) return

  saveSearch(term)
  close()
  await navigateTo({ path: '/busca', query: { q: term } })
}

function pick(term: string) {
  draft.value = term
  submit()
}

function onFocusOut(event: FocusEvent) {
  const box = event.currentTarget as HTMLElement
  if (!box.contains(event.relatedTarget as Node)) close()
}
</script>

<template>
  <header class="relative h-20">
    <div
      v-if="open && showSearch"
      class="absolute inset-x-0 top-0 z-50 overflow-hidden rounded-xl border-2 border-primary bg-surface shadow-default"
      @focusout="onFocusOut"
      @keydown.esc="close"
    >
      <div class="flex h-[76px] items-center gap-4 px-6">
        <IconSearch class="shrink-0 text-primary" />
        <input
          ref="input"
          v-model="draft"
          type="text"
          placeholder="Digite o nome do projeto..."
          class="min-w-0 flex-1 bg-transparent text-search text-ink outline-none placeholder:text-placeholder"
          @keydown.enter="submit"
        />
        <span v-if="draft.trim().length >= 3" class="text-caption text-muted">Pressione ENTER</span>
      </div>

      <ul v-if="history.length">
        <li
          v-for="term in history"
          :key="term"
          class="flex h-[52px] items-center gap-4 border-t border-background px-6 text-body leading-4 text-muted"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l4 2" />
          </svg>
          <button type="button" class="flex-1 text-left" @mousedown.prevent @click="pick(term)">
            {{ term }}
          </button>
          <button
            type="button"
            aria-label="Remover"
            class="mr-4"
            @mousedown.prevent
            @click="removeSearch(term)"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 15 15"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
            >
              <path d="m3 3 9 9M12 3l-9 9" />
            </svg>
          </button>
        </li>
      </ul>
    </div>

    <div
      v-else-if="!current || !showSearch"
      class="flex h-full items-center justify-center border border-black bg-ink shadow-default"
    >
      <NuxtLink to="/">
        <img src="/images/logo.svg" alt="Gerenciador de Projetos" width="193" height="72" />
      </NuxtLink>
      <button
        v-if="showSearch"
        type="button"
        aria-label="Buscar"
        class="absolute top-1/2 right-16 -translate-y-1/2 text-white"
        @click="openSearch"
      >
        <IconSearch />
      </button>
    </div>

    <button
      v-else
      type="button"
      class="flex h-full w-full items-center gap-4 rounded-xl border-2 border-primary bg-surface px-6 text-left text-search text-ink shadow-default"
      @click="openSearch"
    >
      <IconSearch class="text-primary" />
      {{ current }}
    </button>
  </header>
</template>
