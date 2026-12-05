import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import type { VueWrapper } from '@vue/test-utils'
import NewProjectPage from './new.vue'

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateTo)

function mountPage() {
  return mountSuspended(NewProjectPage, { route: '/projects/new' })
}

async function chooseCover(page: VueWrapper, file: File) {
  const input = page.get('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
}

describe('Novo projeto', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    navigateTo.mockReset()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:capa')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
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

  it('cria o projeto e volta para a listagem', async () => {
    const page = await mountPage()

    await page.get('#name').setValue('Projeto Iridium')
    await page.get('#client').setValue('Clicksign')
    await page.get('#start-date').setValue('2026-01-10')
    await page.get('#end-date').setValue('2026-03-20')
    await page.get('form').trigger('submit')

    expect(useProjectsStore().items).toMatchObject([
      { name: 'Projeto Iridium', client: 'Clicksign', startDate: '2026-01-10', endDate: '2026-03-20', favorite: false },
    ])
    expect(navigateTo).toHaveBeenCalledWith('/')
  })
})
