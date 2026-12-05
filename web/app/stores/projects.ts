import type { ProjectInput } from '~/schemas/project'

export type Project = ProjectInput & { id: number }

export const useProjectsStore = defineStore('projects', () => {
  const search = ref('')
  const items = ref<Project[]>([])

  function create(input: ProjectInput) {
    const project = { ...input, id: Date.now() }
    items.value.push(project)
    return project
  }

  return { search, items, create }
})
