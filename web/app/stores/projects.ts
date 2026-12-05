import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { ProjectInput } from '~/schemas/project'

export type Project = ProjectInput & {
  id: number
  favorite: boolean
  coverUrl?: string
}

export const useProjectsStore = defineStore('projects', () => {
  const search = ref('')
  const items = ref<Project[]>([])
  let nextId = 1

  function create(input: ProjectInput) {
    const project: Project = {
      ...input,
      id: nextId++,
      favorite: false,
      coverUrl: input.cover ? URL.createObjectURL(input.cover) : undefined,
    }
    items.value.push(project)
    return project
  }

  return { search, items, create }
})
