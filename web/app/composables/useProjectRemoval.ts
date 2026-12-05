import type { Project } from '~/stores/projects'

const pending = shallowRef<Project>()
let origin: HTMLElement | undefined

export function useProjectRemoval() {
  const store = useProjectsStore()

  function request(project: Project, from?: HTMLElement) {
    pending.value = project
    origin = from
  }

  function cancel() {
    pending.value = undefined
  }

  function confirm() {
    if (pending.value) store.remove(pending.value.id)
    pending.value = undefined
    origin = undefined
  }

  function restoreFocus() {
    const target = origin ?? document.querySelector<HTMLElement>('main h1')
    target?.focus()
    origin = undefined
  }

  return { pending: readonly(pending), request, cancel, confirm, restoreFocus }
}
