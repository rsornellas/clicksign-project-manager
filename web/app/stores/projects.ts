import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { ProjectChanges, ProjectInput } from '~/schemas/project'
import { fold } from '../utils/highlight'

export type Project = ProjectInput & {
  id: number
  favorite: boolean
  coverUrl?: string
}

export type ProjectSort = 'alphabetical' | 'recent' | 'ending'

function today() {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

type Comparator = (a: Project, b: Project) => number

const byName: Comparator = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
const byCreation: Comparator = (a, b) => a.id - b.id

const chain =
  (...comparators: Comparator[]): Comparator =>
  (a, b) => {
    for (const compare of comparators) {
      const result = compare(a, b)
      if (result !== 0) return result
    }
    return 0
  }

const isEnded = (project: Project, now: string) => project.endDate < now

const byNewestStart: Comparator = (a, b) => compareText(b.startDate, a.startDate)

const byDeadline: Comparator = (a, b) => {
  const now = today()
  const aEnded = isEnded(a, now)
  if (aEnded !== isEnded(b, now)) return aEnded ? 1 : -1
  return aEnded ? compareText(b.endDate, a.endDate) : compareText(a.endDate, b.endDate)
}

const comparators: Record<ProjectSort, Comparator> = {
  alphabetical: chain(byName, byCreation),
  recent: chain(byNewestStart, byName, byCreation),
  ending: chain(byDeadline, byName, byCreation),
}

export const useProjectsStore = defineStore('projects', () => {
  const favoritesOnly = ref(false)
  const sort = ref<ProjectSort>('alphabetical')
  const items = ref<Project[]>([])
  let nextId = 1

  const visible = computed(() => {
    const list = favoritesOnly.value
      ? items.value.filter((project) => project.favorite)
      : [...items.value]
    return list.sort(comparators[sort.value])
  })

  function search(term: string) {
    const needle = fold(term.trim())
    return items.value
      .filter((project) => fold(project.name).includes(needle))
      .sort(comparators.alphabetical)
  }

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

  function find(id: number) {
    return items.value.find((item) => item.id === id)
  }

  function update(id: number, { cover, ...fields }: ProjectChanges) {
    const project = find(id)
    if (!project) return

    Object.assign(project, fields)
    if (cover !== undefined) {
      if (project.coverUrl) URL.revokeObjectURL(project.coverUrl)
      project.cover = cover ?? undefined
      project.coverUrl = cover ? URL.createObjectURL(cover) : undefined
    }
  }

  function toggleFavorite(id: number) {
    const project = find(id)
    if (project) project.favorite = !project.favorite
  }

  function remove(id: number) {
    const project = find(id)
    if (project?.coverUrl) URL.revokeObjectURL(project.coverUrl)
    items.value = items.value.filter((item) => item.id !== id)
  }

  return {
    search,
    favoritesOnly,
    sort,
    items,
    visible,
    find,
    create,
    update,
    toggleFavorite,
    remove,
  }
})
