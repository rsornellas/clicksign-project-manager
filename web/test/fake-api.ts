import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { readBody, setResponseStatus, type H3Event } from 'h3'
import { fold } from '~/utils/highlight'

export type ApiProject = {
  id: number
  name: string
  client: string
  start_date: string
  end_date: string
  favorite: boolean
  cover_url: string | null
}

type Seed = {
  name: string
  client?: string
  startDate?: string
  endDate?: string
  favorite?: boolean
  coverUrl?: string
}

type Action = 'list' | 'create' | 'get' | 'update' | 'remove'

type Failure = { status: number; body?: unknown }

const PAGE_SIZE = 20
const MAX_ID = 100

const state = {
  projects: [] as ApiProject[],
  nextId: 1,
  failures: {} as Partial<Record<Action, Failure>>,
  updates: 0,
  removals: 0,
}

let registered = false

function alphabetical(a: ApiProject, b: ApiProject) {
  const left = fold(a.name)
  const right = fold(b.name)
  if (left !== right) return left < right ? -1 : 1
  return a.id - b.id
}

function fail(event: H3Event, failure: Failure) {
  setResponseStatus(event, failure.status)
  return failure.body ?? { error: 'internal' }
}

function notFound(event: H3Event) {
  return fail(event, { status: 404, body: { error: 'not_found' } })
}

const fields = ['name', 'client', 'start_date', 'end_date', 'favorite'] as const

function register() {
  registerEndpoint('/projects', {
    method: 'GET',
    handler: (event) => {
      if (state.failures.list) return fail(event, state.failures.list)
      const sorted = [...state.projects].sort(alphabetical)
      return {
        data: sorted.slice(0, PAGE_SIZE),
        meta: {
          total: state.projects.length,
          next_cursor: sorted.length > PAGE_SIZE ? 'next' : null,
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
        cover_url: null,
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
    failWith(action: Action, status: number, body?: unknown) {
      state.failures[action] = { status, body }
    },
  }
}
