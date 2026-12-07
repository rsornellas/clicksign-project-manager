import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import type { ProjectChanges, ProjectInput } from '~/schemas/project'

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

export const useProjectsStore = defineStore('projects', () => {
  const favoritesOnly = ref(false)
  const sort = ref<ProjectSort>('alphabetical')
  const total = ref(0)
  const pending = reactive(new Set<number>())

  const api = () => $fetch.create({ baseURL: useRuntimeConfig().public.apiUrl })

  let outdated = false

  function withLocalCover(project: Project) {
    const local = find(project.id)
    if (!project.coverUrl && local?.coverUrl) {
      project.cover = local.cover
      project.coverUrl = local.coverUrl
    }
    return project
  }

  function cursorPages(onPage: (page: ApiPage) => void = () => {}) {
    const items = ref<Project[]>([])
    const cursor = ref<string | null>(null)
    const status = ref<'idle' | 'ready' | 'failed'>('idle')
    const query = ref<Record<string, string>>({})
    let version = 0
    let loadingMoreOf = -1

    async function first(next: Record<string, string>) {
      cursor.value = null
      const current = ++version
      try {
        const page = await api()<ApiPage>('/projects', { query: next })
        if (current !== version) return
        items.value = page.data.map(fromApi).map(withLocalCover)
        query.value = next
        cursor.value = page.meta.next_cursor
        status.value = 'ready'
        onPage(page)
      } catch {
        if (current === version) status.value = 'failed'
      }
    }

    async function more() {
      const after = cursor.value
      const current = version
      if (!after || loadingMoreOf === current) return
      loadingMoreOf = current
      try {
        const page = await api()<ApiPage>('/projects', {
          query: { ...query.value, cursor: after },
        })
        if (current !== version) return
        items.value = [...items.value, ...page.data.map(fromApi)]
        cursor.value = page.meta.next_cursor
        onPage(page)
      } catch {
        return
      } finally {
        if (loadingMoreOf === current) loadingMoreOf = -1
      }
    }

    return { items, status, query, first, more }
  }

  const listing = cursorPages((page) => (total.value = page.meta.total))
  const { items, status, more: loadMore } = listing

  async function fetchFirstPage() {
    outdated = false
    await listing.first({
      sort: sort.value,
      ...(favoritesOnly.value && { favorite: 'true' }),
    })
  }

  async function load() {
    if (status.value === 'ready' && !outdated) return
    await fetchFirstPage()
  }

  watch([sort, favoritesOnly], () => {
    if (status.value !== 'idle') fetchFirstPage()
  })

  const visible = computed(() =>
    favoritesOnly.value ? items.value.filter((project) => project.favorite) : items.value,
  )

  const searching = cursorPages()
  const { items: results, status: resultsStatus, more: loadMoreResults } = searching
  const resultsTerm = computed(() => searching.query.value.q ?? '')

  async function search(term: string) {
    await searching.first({ q: term })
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

  const findResult = (id: number) => results.value.find((item) => item.id === id)

  async function toggleFavorite(id: number) {
    const project = find(id) ?? findResult(id)
    if (!project || pending.has(id)) return

    pending.add(id)
    const saved = await api()<ApiProject>(`/projects/${id}`, {
      method: 'PATCH',
      body: { favorite: !project.favorite },
    }).catch(() => undefined)
    pending.delete(id)
    if (!saved) return

    const listed = find(id)
    if (listed) listed.favorite = saved.favorite
    else outdated = true
    const result = findResult(id)
    if (result) result.favorite = saved.favorite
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
    const listed = find(id)
    const result = findResult(id)
    if (!listed && !result) return
    const coverUrl = listed?.coverUrl ?? result?.coverUrl
    if (coverUrl) URL.revokeObjectURL(coverUrl)
    items.value = items.value.filter((item) => item.id !== id)
    results.value = results.value.filter((item) => item.id !== id)
    if (listed || status.value === 'ready') total.value--
  }

  return {
    search,
    results,
    resultsTerm,
    resultsStatus,
    loadMoreResults,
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
