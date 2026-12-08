import { registerEndpoint } from '@nuxt/test-utils/runtime'
import {
  getQuery,
  readBody,
  readMultipartFormData,
  setResponseHeader,
  setResponseStatus,
  type H3Event,
} from 'h3'
import { fold } from '~/utils/highlight'

export type ApiProject = {
  id: number
  name: string
  client: string
  start_date: string
  end_date: string
  favorite: boolean
  cover_url: string | null
  cover_key?: string
}

type StoredCover = { key: string; contentType: string; filename?: string }

type Seed = {
  name: string
  client?: string
  startDate?: string
  endDate?: string
  favorite?: boolean
  coverUrl?: string
}

type Action = 'list' | 'create' | 'get' | 'update' | 'remove' | 'upload' | 's3'

type Failure = { status: number; body?: unknown; requestId?: string }

const PAGE_SIZE = 20
const MAX_ID = 100

type ListQuery = { sort?: string; favorite?: string; q?: string; cursor?: string }

const state = {
  projects: [] as ApiProject[],
  nextId: 1,
  failures: {} as Partial<Record<Action, Failure>>,
  updates: 0,
  removals: 0,
  lists: [] as ListQuery[],
  gates: [] as Promise<void>[],
  uploads: 0,
  covers: [] as StoredCover[],
}

let registered = false

type Comparator = (a: ApiProject, b: ApiProject) => number

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0)

const alphabetical: Comparator = (a, b) => compareText(fold(a.name), fold(b.name)) || a.id - b.id

const recent: Comparator = (a, b) => compareText(b.start_date, a.start_date) || alphabetical(a, b)

function ending(a: ApiProject, b: ApiProject) {
  const today = new Date(Date.now()).toISOString().slice(0, 10)
  const aEnded = a.end_date < today
  if (aEnded !== b.end_date < today) return aEnded ? 1 : -1
  const byDate = aEnded ? compareText(b.end_date, a.end_date) : compareText(a.end_date, b.end_date)
  return byDate || alphabetical(a, b)
}

const sorts: Record<string, Comparator> = { alphabetical, recent, ending }

function fail(event: H3Event, failure: Failure) {
  setResponseStatus(event, failure.status)
  if (failure.requestId) setResponseHeader(event, 'X-Request-Id', failure.requestId)
  return failure.body ?? { error: 'internal' }
}

function notFound(event: H3Event) {
  return fail(event, { status: 404, body: { error: 'not_found' } })
}

const fields = ['name', 'client', 'start_date', 'end_date', 'favorite'] as const

export const S3_URL = '/fake-s3'

function register() {
  registerEndpoint('/uploads', {
    method: 'POST',
    handler: async (event) => {
      if (state.failures.upload) return fail(event, state.failures.upload)
      const body = await readBody(event)
      const key = `uploads/${++state.uploads}`
      return { key, url: S3_URL, fields: { key, 'Content-Type': body.content_type, policy: 'p' } }
    },
  })

  registerEndpoint(S3_URL, {
    method: 'POST',
    handler: async (event) => {
      if (state.failures.s3) return fail(event, state.failures.s3)
      const parts = (await readMultipartFormData(event)) ?? []
      const value = (name: string) => parts.find((part) => part.name === name)?.data.toString()
      const file = parts.find((part) => part.name === 'file')
      state.covers.push({
        key: value('key') ?? '',
        contentType: value('Content-Type') ?? '',
        filename: file?.filename,
      })
      setResponseStatus(event, 204)
      return null
    },
  })

  registerEndpoint('/projects', {
    method: 'GET',
    handler: async (event) => {
      const query = getQuery(event) as ListQuery
      state.lists.push(query)
      await state.gates.shift()
      if (state.failures.list) return fail(event, state.failures.list)
      const term = fold(query.q?.trim() ?? '')
      const compare = term ? alphabetical : sorts[query.sort ?? 'alphabetical']!
      const after = query.cursor ? (JSON.parse(query.cursor) as ApiProject) : undefined
      const sorted = state.projects
        .filter((project) => (term ? fold(project.name).includes(term) : true))
        .filter((project) => term || query.favorite !== 'true' || project.favorite)
        .sort(compare)
        .filter((project) => !after || compare(project, after) > 0)
      const data = sorted.slice(0, PAGE_SIZE)
      return {
        data,
        meta: {
          total: state.projects.length,
          next_cursor: sorted.length > PAGE_SIZE ? JSON.stringify(data.at(-1)) : null,
        },
      }
    },
  })

  registerEndpoint('/projects', {
    method: 'POST',
    handler: async (event) => {
      if (state.failures.create) return fail(event, state.failures.create)
      const body = await readBody(event)
      const project: ApiProject = {
        id: state.nextId++,
        name: body.name,
        client: body.client,
        start_date: body.start_date,
        end_date: body.end_date,
        favorite: false,
        cover_url: body.cover_key ? `https://s3.test/${body.cover_key}` : null,
        cover_key: body.cover_key,
      }
      state.projects.push(project)
      setResponseStatus(event, 201)
      return project
    },
  })

  for (let id = 1; id <= MAX_ID; id++) {
    const find = () => state.projects.find((project) => project.id === id)

    registerEndpoint(`/projects/${id}`, {
      method: 'GET',
      handler: (event) => {
        if (state.failures.get) return fail(event, state.failures.get)
        return find() ?? notFound(event)
      },
    })

    registerEndpoint(`/projects/${id}`, {
      method: 'PATCH',
      handler: async (event) => {
        state.updates++
        if (state.failures.update) return fail(event, state.failures.update)
        const project = find()
        if (!project) return notFound(event)
        const body = await readBody(event)
        for (const field of fields) {
          if (field in body) Object.assign(project, { [field]: body[field] })
        }
        if ('cover_key' in body) {
          project.cover_key = body.cover_key ?? undefined
          project.cover_url = body.cover_key ? `https://s3.test/${body.cover_key}` : null
        }
        return project
      },
    })

    registerEndpoint(`/projects/${id}`, {
      method: 'DELETE',
      handler: (event) => {
        state.removals++
        if (state.failures.remove) return fail(event, state.failures.remove)
        if (!find()) return notFound(event)
        state.projects = state.projects.filter((project) => project.id !== id)
        setResponseStatus(event, 204)
        return null
      },
    })
  }
}

export function fakeApi() {
  state.projects = []
  state.nextId = 1
  state.failures = {}
  state.updates = 0
  state.removals = 0
  state.lists = []
  state.gates = []
  state.uploads = 0
  state.covers = []
  if (!registered) {
    register()
    registered = true
  }

  return {
    seed(...items: Seed[]) {
      return items.map((item) => {
        const project: ApiProject = {
          id: state.nextId++,
          name: item.name,
          client: item.client ?? 'Clicksign',
          start_date: item.startDate ?? '2026-01-10',
          end_date: item.endDate ?? '2026-03-20',
          favorite: item.favorite ?? false,
          cover_url: item.coverUrl ?? null,
        }
        state.projects.push(project)
        return project
      })
    },
    get projects() {
      return state.projects
    },
    get updates() {
      return state.updates
    },
    get removals() {
      return state.removals
    },
    get lists() {
      return state.lists
    },
    get uploads() {
      return state.uploads
    },
    get covers() {
      return state.covers
    },
    holdNextList() {
      let release = () => {}
      state.gates.push(new Promise<void>((resolve) => (release = resolve)))
      return release
    },
    failWith(action: Action, status: number, body?: unknown, requestId?: string) {
      state.failures[action] = { status, body, requestId }
    },
    recover(action: Action) {
      state.failures = { ...state.failures, [action]: undefined }
    },
  }
}
