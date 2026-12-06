<script setup lang="ts">
import type { ProjectSort } from '~/stores/projects'

const options: { value: ProjectSort; label: string }[] = [
  { value: 'alphabetical', label: 'Ordem alfabética' },
  { value: 'recent', label: 'Iniciados mais recentes' },
  { value: 'ending', label: 'Prazo mais próximo' },
]

const selected = defineModel<ProjectSort>({ required: true })

const id = useId()
const open = ref(false)
const active = ref(0)

const selectedIndex = computed(() => options.findIndex((option) => option.value === selected.value))
const optionId = (index: number) => `${id}-option-${index}`

function show() {
  active.value = Math.max(selectedIndex.value, 0)
  open.value = true
}

function close() {
  open.value = false
}

function choose(index: number) {
  selected.value = options[index]!.value
  close()
}

function move(to: number) {
  active.value = Math.min(Math.max(to, 0), options.length - 1)
}

function onKeydown(event: KeyboardEvent) {
  if (!open.value) {
    if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault()
      show()
    }
    return
  }

  const actions: Record<string, () => void> = {
    ArrowDown: () => move(active.value + 1),
    ArrowUp: () => move(active.value - 1),
    Home: () => move(0),
    End: () => move(options.length - 1),
    Enter: () => choose(active.value),
    ' ': () => choose(active.value),
    Escape: close,
  }

  const action = actions[event.key]
  if (!action) return
  event.preventDefault()
  action()
}
</script>

<template>
  <div class="relative w-[296px]" @focusout="close">
    <button
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      aria-label="Ordenar projetos"
      :aria-expanded="open"
      :aria-controls="`${id}-listbox`"
      :aria-activedescendant="open ? optionId(active) : undefined"
      class="relative flex h-10 w-full items-center rounded-md border bg-white pl-4 text-left text-base leading-[18px] text-ink outline-none"
      :class="open ? 'rounded-b-none border-primary' : 'border-muted focus-visible:border-primary'"
      @click="open ? close() : show()"
      @keydown="onKeydown"
    >
      {{ options[selectedIndex]?.label }}
      <span
        class="absolute top-1 right-1 flex size-8 items-center justify-center transition-transform"
        :class="open ? 'rotate-180 text-primary' : 'text-muted'"
      >
        <IconChevronDown />
      </span>
    </button>

    <ul
      v-show="open"
      :id="`${id}-listbox`"
      role="listbox"
      aria-label="Ordenar projetos"
      class="absolute top-[39px] left-0 z-10 w-full overflow-hidden rounded-b-xl border border-primary bg-white shadow-default"
    >
      <li
        v-for="(option, index) in options"
        :id="optionId(index)"
        :key="option.value"
        role="option"
        :aria-selected="option.value === selected"
        class="flex h-[54px] cursor-pointer items-center pl-4 text-base leading-4 text-ink not-last:border-b not-last:border-divider"
        :class="{ 'bg-background': index === active }"
        @mousedown.prevent
        @mouseenter="active = index"
        @click="choose(index)"
      >
        {{ option.label }}
      </li>
    </ul>
  </div>
</template>
