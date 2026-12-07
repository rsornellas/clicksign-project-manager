import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import type { Pinia } from 'pinia'
import { chooseCover, freshPinia, stubObjectUrls } from '../../../../test/project-page'
import { fakeApi } from '../../../../test/fake-api'
import EditProjectPage from './edit.vue'

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateTo)

const project = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

const saved = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  start_date: '2026-01-10',
  end_date: '2026-03-20',
}

let pinia: Pinia
let api: ReturnType<typeof fakeApi>

function seeded(extra: { favorite?: boolean; coverUrl?: string } = {}) {
  const [item] = api.seed({ ...project, ...extra })
  return item!.id
}

async function fromListing(extra: { favorite?: boolean; coverUrl?: string } = {}) {
  const id = seeded(extra)
  const store = useProjectsStore()
  await store.load()
  return { store, id }
}

async function reloaded(id: number) {
  pinia = freshPinia()
  const store = useProjectsStore()
  await store.load()
  return store.find(id)?.coverUrl
}

function mountPage(id: number) {
  return mountSuspended(EditProjectPage, {
    route: `/projects/${id}/edit`,
    global: { plugins: [pinia] },
  })
}

async function submit(page: Awaited<ReturnType<typeof mountPage>>) {
  await page.get('form').trigger('submit')
  await vi.waitFor(() =>
    expect(page.get('button[type="submit"]').attributes('disabled')).toBeUndefined(),
  )
  await flushPromises()
}

describe('Editar projeto', () => {
  beforeEach(() => {
    pinia = freshPinia()
    api = fakeApi()
    navigateTo.mockReset()
    stubObjectUrls()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('abre o formulário preenchido pela API, mesmo depois de recarregar a página', async () => {
    const id = seeded()

    const page = await mountPage(id)

    expect(page.get('h1').text()).toBe('Editar projeto')
    expect((page.get('#name').element as HTMLInputElement).value).toBe('Projeto Iridium')
    expect((page.get('#client').element as HTMLInputElement).value).toBe('Clicksign')
    expect((page.get('#start-date').element as HTMLInputElement).value).toBe('2026-01-10')
    expect((page.get('#end-date').element as HTMLInputElement).value).toBe('2026-03-20')
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('volta para a listagem quando o projeto não existe', async () => {
    await mountPage(99)

    expect(navigateTo).toHaveBeenCalledWith('/', { replace: true })
  })

  it('volta para a listagem quando a API falha ao buscar o projeto', async () => {
    const id = seeded()
    api.failWith('get', 500)

    await mountPage(id)

    expect(navigateTo).toHaveBeenCalledWith('/', { replace: true })
  })

  it('salva as alterações na API mantendo o favorito e volta para a listagem', async () => {
    const id = seeded({ favorite: true })
    const page = await mountPage(id)

    await page.get('#name').setValue('Projeto Órion')
    await page.get('#client').setValue('Acme')
    await page.get('#end-date').setValue('2026-05-01')
    await submit(page)

    expect(api.projects).toEqual([
      expect.objectContaining({
        ...saved,
        name: 'Projeto Órion',
        client: 'Acme',
        end_date: '2026-05-01',
        favorite: true,
      }),
    ])
    expect(navigateTo).toHaveBeenCalledWith('/')
  })

  it('leva as alterações para a listagem já carregada', async () => {
    const { store, id } = await fromListing()
    const page = await mountPage(id)

    await page.get('#name').setValue('Projeto Órion')
    await submit(page)

    expect(store.find(id)).toMatchObject({ ...project, id, name: 'Projeto Órion' })
  })

  it('habilita o salvar de início e desabilita com um campo inválido', async () => {
    const id = seeded()
    const page = await mountPage(id)
    const submitButton = page.get('button[type="submit"]')

    expect(submitButton.attributes('disabled')).toBeUndefined()

    await page.get('#name').setValue('Iridium')
    expect(submitButton.attributes('disabled')).toBeDefined()
  })

  it('salva sem mudanças e volta para a listagem', async () => {
    const id = seeded()
    const page = await mountPage(id)

    await submit(page)

    expect(api.projects).toEqual([expect.objectContaining({ ...saved, id, favorite: false })])
    expect(navigateTo).toHaveBeenCalledWith('/')
  })

  it('mostra o erro da API embaixo do campo culpado', async () => {
    const id = seeded()
    api.failWith('update', 422, {
      errors: [{ field: 'client', code: 'required', message: 'Cliente recusado pela API' }],
    })
    const page = await mountPage(id)

    await submit(page)

    expect(page.get('#client-error').text()).toBe('Cliente recusado pela API')
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('mostra um aviso e mantém o formulário quando a API falha ao salvar', async () => {
    const id = seeded()
    api.failWith('update', 500)
    const page = await mountPage(id)

    await page.get('#name').setValue('Projeto Órion')
    await submit(page)

    expect(page.get('[role="alert"]').text()).toBe(
      'Não foi possível salvar o projeto. Tente novamente.',
    )
    expect((page.get('#name').element as HTMLInputElement).value).toBe('Projeto Órion')
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('volta para a listagem sem o projeto quando ele foi removido antes de salvar', async () => {
    const { store, id } = await fromListing()
    const page = await mountPage(id)
    api.projects.splice(0)

    await submit(page)

    expect(store.find(id)).toBeUndefined()
    expect(store.total).toBe(0)
    expect(navigateTo).toHaveBeenCalledWith('/')
  })

  it('mostra a capa atual e a mantém ao salvar sem mexer nela, mesmo depois de recarregar', async () => {
    const { store, id } = await fromListing({ coverUrl: 'https://capa' })
    const page = await mountPage(id)

    expect(page.get('img[alt="Capa do projeto"]').attributes('src')).toBe('https://capa')

    await submit(page)
    expect(api.uploads).toBe(0)
    expect(store.find(id)?.coverUrl).toBe('https://capa')
    expect(await reloaded(id)).toBe('https://capa')
  })

  it('tira a capa e o projeto continua sem capa depois de recarregar', async () => {
    const { store, id } = await fromListing({ coverUrl: 'https://capa' })
    const page = await mountPage(id)

    await page.get('button[aria-label="Remover capa"]').trigger('click')
    expect(page.find('img[alt="Capa do projeto"]').exists()).toBe(false)

    await submit(page)
    expect(api.uploads).toBe(0)
    expect(store.find(id)?.coverUrl).toBeUndefined()
    expect(navigateTo).toHaveBeenCalledWith('/')
    expect(await reloaded(id)).toBeUndefined()
  })

  it('reaproveita a capa já enviada quando a API recusa outro campo', async () => {
    const { id } = await fromListing({ coverUrl: 'https://capa' })
    api.failWith('update', 422, {
      errors: [{ field: 'name', code: 'two_words', message: 'Nome recusado' }],
    })
    const page = await mountPage(id)
    await page.get('button[aria-label="Remover capa"]').trigger('click')
    await chooseCover(page, new File(['nova'], 'nova.png', { type: 'image/png' }))
    await submit(page)
    expect(page.get('#name-error').text()).toBe('Nome recusado')

    api.recover('update')
    await page.get('#name').setValue('Projeto Iridium Novo')
    await submit(page)

    expect(navigateTo).toHaveBeenCalledWith('/')
    expect(api.uploads).toBe(1)
    expect(api.projects).toMatchObject([{ cover_key: 'uploads/1' }])
  })

  it('troca a capa por outra e a nova continua depois de recarregar', async () => {
    const { store, id } = await fromListing({ coverUrl: 'https://capa' })
    const page = await mountPage(id)
    vi.mocked(URL.createObjectURL).mockReturnValue('blob:nova')

    await page.get('button[aria-label="Remover capa"]').trigger('click')
    await chooseCover(page, new File(['nova'], 'nova.jpg', { type: 'image/jpeg' }))
    expect(page.get('img[alt="Capa do projeto"]').attributes('src')).toBe('blob:nova')

    await submit(page)
    expect(api.covers).toEqual([
      { key: 'uploads/1', contentType: 'image/jpeg', filename: 'nova.jpg' },
    ])
    expect(store.find(id)?.coverUrl).toBe('https://s3.test/uploads/1')
    expect(navigateTo).toHaveBeenCalledWith('/')
    expect(await reloaded(id)).toBe('https://s3.test/uploads/1')
  })
})
