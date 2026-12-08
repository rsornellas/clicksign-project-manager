import { defineStore } from 'pinia'
import { computed, reactive, ref, watch } from 'vue'
import type { ProjectChanges, ProjectInput } from '~/schemas/project'

export type Project = ProjectInput & {
  id: number
  favorite: boolean
  coverUrl?: string
}

export type ProjectSort = 'alphabetical' | 'recent' | 'ending'

export type ProjectField = 'name' | 'client' | 'startDate' | 'endDate' | 'cover'

type ApiProject = {
  id: number
  name: string
  client: string
  start_date: string
  end_date: string
  favorite: boolean
  cover_url: string | null
}

type ApiUpload = { key: string; url: string; fields: Record<string, string> }

type ApiPage = { data: ApiProject[]; meta: { total: number; next_cursor: string | null } }

type ApiFieldError = { field: string; code: string; message: string }

const apiFields: Record<string, ProjectField> = {
  name: 'name',
  client: 'client',
  start_date: 'startDate',
  end_date: 'endDate',
  cover_key: 'cover',
  content_type: 'cover',
}

const COVER_UPLOAD_MESSAGE = 'Não foi possível enviar a imagem. Tente novamente.'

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

type ApiFailure = {
  status?: number
  data?: { errors?: ApiFieldError[] }
  response?: { headers: Headers }
}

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

  const api = () => {
    const tracker = useNuxtApp().$posthog
    const request = $fetch.create({ baseURL: useRuntimeConfig().public.apiUrl })
    return <T = unknown>(path: string, options: Parameters<typeof request>[1] = {}) =>
      request<T>(path, options).catch((error: unknown) => {
        const status = (error as ApiFailure).status
        if (!status || status >= 500) {
          tracker?.captureException(error, {
            request_id: (error as ApiFailure).response?.headers.get('X-Request-Id') ?? undefined,
            status,
            method: options.method ?? 'GET',
            path,
          })
        }
        throw error
      })
  }

  let outdated = false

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
        items.value = page.data.map(fromApi)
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

  let sentCover: { file: File; key: string } | undefined

  async function uploadCover(cover: File) {
    if (sentCover?.file === cover) return sentCover.key
    const upload = await api()<ApiUpload>('/uploads', {
      method: 'POST',
      body: { content_type: cover.type },
    })
    const form = new FormData()
    for (const [field, value] of Object.entries(upload.fields)) form.append(field, value)
    form.append('file', cover)
    try {
      await $fetch(upload.url, { method: 'POST', body: form })
    } catch {
      throw new ProjectSaveError({ cover: COVER_UPLOAD_MESSAGE }, false)
    }
    sentCover = { file: cover, key: upload.key }
    return upload.key
  }

  async function create({ name, client, startDate, endDate, cover }: ProjectInput) {
    let created: ApiProject
    try {
      const coverKey = cover ? await uploadCover(cover) : undefined
      created = await api()<ApiProject>('/projects', {
        method: 'POST',
        body: { name, client, start_date: startDate, end_date: endDate, cover_key: coverKey },
      })
    } catch (error) {
      const saveError = error instanceof ProjectSaveError ? error : toSaveError(error)
      if (saveError.general || saveError.fields.cover) sentCover = undefined
      throw saveError
    }
    sentCover = undefined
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
    return fromApi(saved)
  }

  async function update(id: number, { cover, ...fields }: Partial<ProjectChanges>) {
    let saved: ApiProject
    try {
      const coverKey = cover ? await uploadCover(cover) : cover
      saved = await api()<ApiProject>(`/projects/${id}`, {
        method: 'PATCH',
        body: {
          name: fields.name,
          client: fields.client,
          start_date: fields.startDate,
          end_date: fields.endDate,
          cover_key: coverKey,
        },
      })
    } catch (error) {
      if (isNotFound(error)) {
        discard(id)
        throw new ProjectNotFoundError()
      }
      const saveError = error instanceof ProjectSaveError ? error : toSaveError(error)
      if (saveError.general || saveError.fields.cover) sentCover = undefined
      throw saveError
    }
    sentCover = undefined

    outdated = true
    const project = find(id)
    if (project) Object.assign(project, fromApi(saved))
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
