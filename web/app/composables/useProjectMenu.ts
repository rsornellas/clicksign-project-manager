const openMenu = shallowRef<symbol>()

export function useProjectMenu() {
  const key = Symbol('project-menu')
  const open = computed(() => openMenu.value === key)

  function show() {
    openMenu.value = key
  }

  function close() {
    if (open.value) openMenu.value = undefined
  }

  return { open, show, close }
}
