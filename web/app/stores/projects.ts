import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import type { ProjectChanges, ProjectInput } from '~/schemas/project'
import { fold } from '../utils/highlight'

export type Project = ProjectInput & {
  id: number
  favorite: boolean
  coverUrl?: string
}

export type ProjectSort = 'alphabetical' | 'recent' | 'ending'

export type ProjectField = 'name' | 'client' | 'startDate' | 'endDate'

type ApiProject = {
  id: number
  name: string
  client: string
  start_date: string
  end_date: string
  favorite: boolean
  cover_url: string | null
}

type ApiPage = { data: ApiProject[]; meta: { total: number; next_cursor: string | null } }

type ApiFieldError = { field: string; code: string; message: string }

const apiFields: Record<string, ProjectField> = {
  name: 'name',
  client: 'client',
  start_date: 'startDate',
  end_date: 'endDate',
}

export class ProjectSaveError extends Error {
  constructor(
    readonly fields: Partial<Record<ProjectField, string>> = {},
    readonly general = true,
  ) {
    super('Não foi possível salvar o projeto')
  }
}

export class ProjectNotFoundError extends Error {}

export class ProjectRemoveError extends Error {
  constructor() {
    super('Não foi possível remover o projeto')
  }
}

function fromApi(project: ApiProject): Project {
  return {
    id: project.id,
    name: project.name,
    client: project.client,
    startDate: project.start_date,
    endDate: project.end_date,
    favorite: project.favorite,
    coverUrl: project.cover_url ?? undefined,
  }
}

type ApiFailure = { status?: number; data?: { errors?: ApiFieldError[] } }

function toSaveError(error: unknown) {
  const { status, data } = (error ?? {}) as ApiFailure
  if (status !== 422) return new ProjectSaveError()

  const fields: Partial<Record<ProjectField, string>> = {}
  let general = false
  for (const item of data?.errors ?? []) {
    const field = apiFields[item.field]
    if (field) fields[field] ??= item.message
    else general = true
  }
  return new ProjectSaveError(fields, general || !Object.keys(fields).length)
}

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
  const total = ref(0)
  const status = ref<'idle' | 'ready' | 'failed'>('idle')
  const pending = reactive(new Set<number>())

  const api = () => $fetch.create({ baseURL: useRuntimeConfig().public.apiUrl })

  async function load() {
    if (status.value === 'ready') return
    try {
      const page = await api()<ApiPage>('/projects')
      items.value = page.data.map(fromApi)
      total.value = page.meta.total
      status.value = 'ready'
    } catch {
      status.value = 'failed'
    }
  }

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

  async function create({ name, client, startDate, endDate }: ProjectInput) {
    let created: ApiProject
    try {
      created = await api()<ApiProject>('/projects', {
        method: 'POST',
        body: { name, client, start_date: startDate, end_date: endDate },
      })
    } catch (error) {
      throw toSaveError(error)
    }
    const project = fromApi(created)
    items.value.push(project)
    total.value++
    return project
  }

  function find(id: number) {
    return items.value.find((item) => item.id === id)
  }

  async function get(id: number) {
    let saved: ApiProject
    try {
      saved = await api()<ApiProject>(`/projects/${id}`)
    } catch {
      return undefined
    }
    const project = fromApi(saved)
    const local = find(id)
    if (!project.coverUrl && local?.coverUrl) {
      project.cover = local.cover
      project.coverUrl = local.coverUrl
    }
    return project
  }

  async function update(id: number, { cover, ...fields }: Partial<ProjectChanges>) {
    let saved: ApiProject
    try {
      saved = await api()<ApiProject>(`/projects/${id}`, {
        method: 'PATCH',
        body: {
          name: fields.name,
          client: fields.client,
          start_date: fields.startDate,
          end_date: fields.endDate,
        },
      })
    } catch (error) {
      if ((error as ApiFailure)?.status === 404) {
        discard(id)
        throw new ProjectNotFoundError()
      }
      throw toSaveError(error)
    }

    const project = find(id)
    if (!project) return

    const { coverUrl, ...changes } = fromApi(saved)
    Object.assign(project, changes)
    project.coverUrl ??= coverUrl
    if (cover !== undefined) {
      if (project.coverUrl) URL.revokeObjectURL(project.coverUrl)
      project.cover = cover ?? undefined
      project.coverUrl = cover ? URL.createObjectURL(cover) : undefined
    }
  }

  async function toggleFavorite(id: number) {
    const project = find(id)
    if (!project || pending.has(id)) return

    pending.add(id)
    const saved = await api()<ApiProject>(`/projects/${id}`, {
      method: 'PATCH',
      body: { favorite: !project.favorite },
    }).catch(() => undefined)
    pending.delete(id)
    if (saved) project.favorite = saved.favorite
  }

  async function remove(id: number) {
    try {
      await api()(`/projects/${id}`, { method: 'DELETE' })
    } catch (error) {
      if ((error as ApiFailure)?.status !== 404) throw new ProjectRemoveError()
    }
    discard(id)
  }

  function discard(id: number) {
    const project = find(id)
    if (!project) return
    if (project.coverUrl) URL.revokeObjectURL(project.coverUrl)
    items.value = items.value.filter((item) => item.id !== id)
    total.value--
  }

  return {
    search,
    favoritesOnly,
    sort,
    items,
    total,
    status,
    load,
    visible,
    find,
    get,
    create,
    update,
    toggleFavorite,
    pending,
    remove,
  }
})
