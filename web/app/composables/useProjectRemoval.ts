import type { Project } from '~/stores/projects'

const pending = shallowRef<Project>()
let origin: HTMLElement | null = null

export function useProjectRemoval() {
  const store = useProjectsStore()

  function request(project: Project, from: HTMLElement | null) {
    pending.value = project
    origin = from
  }

  function cancel() {
    pending.value = undefined
  }

  function confirm() {
    store.remove(pending.value!.id)
    pending.value = undefined
    origin = null
  }

  function restoreFocus() {
    const target = origin ?? document.querySelector<HTMLElement>('main h1')
    target?.focus()
    origin = null
  }

  return { pending: readonly(pending), request, cancel, confirm, restoreFocus }
}
