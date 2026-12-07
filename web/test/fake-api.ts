import { registerEndpoint } from '@nuxt/test-utils/runtime'
import { readBody, setResponseStatus } from 'h3'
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
}

type Failure = { status: number; body?: unknown }

const PAGE_SIZE = 20

const state = {
  projects: [] as ApiProject[],
  nextId: 1,
  failures: {} as Partial<Record<'GET' | 'POST', Failure>>,
}

let registered = false

function alphabetical(a: ApiProject, b: ApiProject) {
  const left = fold(a.name)
  const right = fold(b.name)
  if (left !== right) return left < right ? -1 : 1
  return a.id - b.id
}

function fail(event: Parameters<typeof setResponseStatus>[0], failure: Failure) {
  setResponseStatus(event, failure.status)
  return failure.body ?? { error: 'internal' }
}

function register() {
  registerEndpoint('/projects', {
    method: 'GET',
    handler: (event) => {
      if (state.failures.GET) return fail(event, state.failures.GET)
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
      if (state.failures.POST) return fail(event, state.failures.POST)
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
}

export function fakeApi() {
  state.projects = []
  state.nextId = 1
  state.failures = {}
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
          cover_url: null,
        }
        state.projects.push(project)
        return project
      })
    },
    get projects() {
      return state.projects
    },
    failWith(method: 'GET' | 'POST', status: number, body?: unknown) {
      state.failures[method] = { status, body }
    },
  }
}
