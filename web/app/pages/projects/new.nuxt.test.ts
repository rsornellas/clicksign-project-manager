import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import type { Pinia } from 'pinia'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { chooseCover, freshPinia, stubObjectUrls } from '../../../test/project-page'
import { fakeApi } from '../../../test/fake-api'
import NewProjectPage from './new.vue'

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateTo)

let pinia: Pinia
let api: ReturnType<typeof fakeApi>

function mountPage() {
  return mountSuspended(NewProjectPage, { route: '/projects/new', global: { plugins: [pinia] } })
}

describe('Novo projeto', () => {
  beforeEach(() => {
    pinia = freshPinia()
    api = fakeApi()
    navigateTo.mockReset()
    stubObjectUrls()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('desabilita o salvar enquanto o formulário está vazio', async () => {
    const page = await mountPage()

    expect(page.get('button[type="submit"]').attributes('disabled')).toBeDefined()
  })

  it('mostra o erro do campo só depois que o usuário sai dele', async () => {
    const page = await mountPage()
    const name = page.get('#name')

    await name.setValue('Iridium')
    expect(page.text()).not.toContain('Por favor, digite ao menos duas palavras')

    await name.trigger('blur')
    expect(page.text()).toContain('Por favor, digite ao menos duas palavras')
  })

  it('mostra a prévia da capa escolhida e volta para a seleção ao remover', async () => {
    const page = await mountPage()

    await chooseCover(page, new File(['capa'], 'capa.png', { type: 'image/png' }))
    expect(page.find('img[alt="Capa do projeto"]').exists()).toBe(true)

    await page.get('button[aria-label="Remover capa"]').trigger('click')
    expect(page.find('img[alt="Capa do projeto"]').exists()).toBe(false)
    expect(page.text()).toContain('Selecionar')
  })

  it('recusa capa que não é jpg nem png', async () => {
    const page = await mountPage()

    await chooseCover(page, new File(['texto'], 'capa.txt', { type: 'text/plain' }))

    expect(page.text()).toContain('Escolha uma imagem .jpg ou .png de até 5 MB')
    expect(page.find('img[alt="Capa do projeto"]').exists()).toBe(false)
  })

  async function fillAndSubmit(page: VueWrapper) {
    await page.get('#name').setValue('Projeto Iridium')
    await page.get('#client').setValue('Clicksign')
    await page.get('#start-date').setValue('2026-01-10')
    await page.get('#end-date').setValue('2026-03-20')
    await page.get('form').trigger('submit')
    await flushPromises()
  }

  it('cria o projeto pela API e volta para a listagem', async () => {
    const page = await mountPage()

    await fillAndSubmit(page)

    await vi.waitFor(() => expect(navigateTo).toHaveBeenCalledWith('/'))
    expect(api.projects).toMatchObject([
      {
        name: 'Projeto Iridium',
        client: 'Clicksign',
        start_date: '2026-01-10',
        end_date: '2026-03-20',
      },
    ])
  })

  it('mostra o erro da API embaixo do campo culpado', async () => {
    api.failWith('create', 422, {
      errors: [{ field: 'start_date', code: 'invalid_date', message: 'Data recusada pela API' }],
    })
    const page = await mountPage()

    await fillAndSubmit(page)

    await vi.waitFor(() =>
      expect(page.get('#start-date-error').text()).toBe('Data recusada pela API'),
    )
    expect(navigateTo).not.toHaveBeenCalled()

    await page.get('#start-date').setValue('2026-01-11')
    expect(page.find('#start-date-error').exists()).toBe(false)
  })

  it('mostra um aviso e mantém o formulário quando a API falha', async () => {
    api.failWith('create', 500)
    const page = await mountPage()

    await fillAndSubmit(page)

    await vi.waitFor(() =>
      expect(page.get('[role="alert"]').text()).toBe(
        'Não foi possível salvar o projeto. Tente novamente.',
      ),
    )
    expect((page.get('#name').element as HTMLInputElement).value).toBe('Projeto Iridium')
    expect(navigateTo).not.toHaveBeenCalled()
  })

  it('tira o erro da API das duas datas quando uma delas muda', async () => {
    api.failWith('create', 422, {
      errors: [{ field: 'end_date', code: 'before_start', message: 'Data final recusada' }],
    })
    const page = await mountPage()

    await fillAndSubmit(page)
    await vi.waitFor(() => expect(page.get('#end-date-error').text()).toBe('Data final recusada'))

    await page.get('#start-date').setValue('2026-01-09')

    expect(page.find('#end-date-error').exists()).toBe(false)
  })

  it('mostra o aviso quando a API recusa um campo que o formulário não tem', async () => {
    api.failWith('create', 422, {
      errors: [
        { field: 'name', code: 'two_words', message: 'Nome recusado' },
        { field: 'cover_key', code: 'cover_not_found', message: 'Capa não encontrada' },
      ],
    })
    const page = await mountPage()

    await fillAndSubmit(page)

    await vi.waitFor(() => expect(page.get('#name-error').text()).toBe('Nome recusado'))
    expect(page.get('[role="alert"]').text()).toBe(
      'Não foi possível salvar o projeto. Tente novamente.',
    )
  })

  it('cria um projeto só com dois cliques seguidos no salvar', async () => {
    const page = await mountPage()
    await page.get('#name').setValue('Projeto Iridium')
    await page.get('#client').setValue('Clicksign')
    await page.get('#start-date').setValue('2026-01-10')
    await page.get('#end-date').setValue('2026-03-20')

    const form = page.get('form')
    await form.trigger('submit')
    expect(page.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    await form.trigger('submit')

    await vi.waitFor(() => expect(navigateTo).toHaveBeenCalledWith('/'))
    expect(api.projects).toHaveLength(1)
  })
})
