import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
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

const isNotFound = (error: unknown) => (error as ApiFailure)?.status === 404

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

type Comparator = (a: Project, b: Project) => number

const byName: Comparator = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })

const alphabetical: Comparator = (a, b) => byName(a, b) || a.id - b.id

export const useProjectsStore = defineStore('projects', () => {
  const favoritesOnly = ref(false)
  const sort = ref<ProjectSort>('alphabetical')
  const items = ref<Project[]>([])
  const total = ref(0)
  const nextCursor = ref<string | null>(null)
  const status = ref<'idle' | 'ready' | 'failed'>('idle')
  const pending = reactive(new Set<number>())

  const api = () => $fetch.create({ baseURL: useRuntimeConfig().public.apiUrl })

  function listQuery(cursor?: string) {
    return {
      sort: sort.value,
      ...(favoritesOnly.value && { favorite: 'true' }),
      ...(cursor && { cursor }),
    }
  }

  let outdated = false

  function withLocalCover(project: Project) {
    const local = find(project.id)
    if (!project.coverUrl && local?.coverUrl) {
      project.cover = local.cover
      project.coverUrl = local.coverUrl
    }
    return project
  }

  let listVersion = 0

  async function fetchFirstPage() {
    outdated = false
    nextCursor.value = null
    const current = ++listVersion
    try {
      const page = await api()<ApiPage>('/projects', { query: listQuery() })
      if (current !== listVersion) return
      items.value = page.data.map(fromApi).map(withLocalCover)
      total.value = page.meta.total
      nextCursor.value = page.meta.next_cursor
      status.value = 'ready'
    } catch {
      if (current === listVersion) status.value = 'failed'
    }
  }

  async function load() {
    if (status.value === 'ready' && !outdated) return
    await fetchFirstPage()
  }

  let loadingMoreOf = -1

  async function loadMore() {
    const cursor = nextCursor.value
    const current = listVersion
    if (!cursor || loadingMoreOf === current) return
    loadingMoreOf = current
    try {
      const page = await api()<ApiPage>('/projects', { query: listQuery(cursor) })
      if (current !== listVersion) return
      items.value = [...items.value, ...page.data.map(fromApi)]
      total.value = page.meta.total
      nextCursor.value = page.meta.next_cursor
    } catch {
      return
    } finally {
      if (loadingMoreOf === current) loadingMoreOf = -1
    }
  }

  watch([sort, favoritesOnly], () => {
    if (status.value !== 'idle') fetchFirstPage()
  })

  const visible = computed(() =>
    favoritesOnly.value ? items.value.filter((project) => project.favorite) : items.value,
  )

  function search(term: string) {
    const needle = fold(term.trim())
    return items.value.filter((project) => fold(project.name).includes(needle)).sort(alphabetical)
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
    outdated = true
    return fromApi(created)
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
    return withLocalCover(fromApi(saved))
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
      if (isNotFound(error)) {
        discard(id)
        throw new ProjectNotFoundError()
      }
      throw toSaveError(error)
    }

    outdated = true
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
      if (!isNotFound(error)) throw error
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
    loadMore,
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
