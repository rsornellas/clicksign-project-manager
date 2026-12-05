import type { Project } from '~/stores/projects'

const pending = shallowRef<Project>()

export function useProjectRemoval() {
  const store = useProjectsStore()

  function request(project: Project) {
    pending.value = project
  }

  function cancel() {
    pending.value = undefined
  }

  function confirm() {
    if (pending.value) store.remove(pending.value.id)
    pending.value = undefined
  }

  return { pending: readonly(pending), request, cancel, confirm }
}
