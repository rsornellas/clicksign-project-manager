import type { Project } from '~/stores/projects'

const pending = shallowRef<Project>()
const removing = ref(false)
const failed = ref(false)
let origin: HTMLElement | null = null

export function useProjectRemoval() {
  const store = useProjectsStore()

  function request(project: Project, from: HTMLElement | null) {
    pending.value = project
    failed.value = false
    origin = from
  }

  function cancel() {
    if (removing.value) return
    pending.value = undefined
    failed.value = false
  }

  async function confirm() {
    if (removing.value || !pending.value) return
    removing.value = true
    failed.value = false
    try {
      await store.remove(pending.value.id)
    } catch {
      failed.value = true
      return
    } finally {
      removing.value = false
    }
    pending.value = undefined
    origin = null
  }

  function restoreFocus() {
    const target = origin ?? document.querySelector<HTMLElement>('main h1')
    target?.focus()
    origin = null
  }

  return {
    pending: readonly(pending),
    removing: readonly(removing),
    failed: readonly(failed),
    request,
    cancel,
    confirm,
    restoreFocus,
  }
}
