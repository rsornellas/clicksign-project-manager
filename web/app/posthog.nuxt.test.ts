import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { freshPinia } from '../test/project-page'
import { mountApp } from '../test/app'
import { fakeApi } from '../test/fake-api'
import { fakePostHog } from '../test/posthog'

const network = vi.hoisted(() => ({ offline: false }))

mockNuxtImport('$fetch', (original) => {
  const failed = () => Promise.reject(new TypeError('Failed to fetch'))
  const cut =
    <F extends (...args: never[]) => unknown>(real: F) =>
    (...args: Parameters<F>) =>
      network.offline ? failed() : real(...args)
  return Object.assign(cut(original), {
    ...original,
    create: (...args: Parameters<typeof original.create>) => cut(original.create(...args)),
  }) as typeof original
})

let api: ReturnType<typeof fakeApi>

beforeEach(() => {
  freshPinia()
  api = fakeApi()
  network.offline = false
})

const alert = 'Não foi possível carregar os projetos.'

describe('Erros no PostHog', () => {
  it('registra a falha da API com o id da request, sem mudar o aviso da tela', async () => {
    const posthog = fakePostHog()
    api.failWith('list', 500, undefined, 'req-123')

    const app = await mountApp('/')

    expect(app.get('[role="alert"]').text()).toBe(alert)
    expect(posthog.captured).toHaveLength(1)
    expect(posthog.captured[0]!.properties).toEqual({
      request_id: 'req-123',
      status: 500,
      method: 'GET',
      path: '/projects',
    })
  })

  it('não registra um erro 4xx, que faz parte do uso normal', async () => {
    const posthog = fakePostHog()
    api.failWith('list', 422, undefined, 'req-422')

    await mountApp('/')

    expect(posthog.captured).toHaveLength(0)
  })

  it('registra a falha de rede sem id de request', async () => {
    const posthog = fakePostHog()
    network.offline = true

    const app = await mountApp('/')

    await vi.waitFor(() => expect(app.get('[role="alert"]').text()).toBe(alert))
    expect(posthog.captured).toHaveLength(1)
    expect(posthog.captured[0]!.properties).toEqual({
      request_id: undefined,
      status: undefined,
      method: 'GET',
      path: '/projects',
    })
  })
})
