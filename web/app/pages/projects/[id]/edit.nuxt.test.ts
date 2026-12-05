import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import EditProjectPage from './edit.vue'

const { navigateTo } = vi.hoisted(() => ({ navigateTo: vi.fn() }))
mockNuxtImport('navigateTo', () => navigateTo)

const project = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

function mountPage(id: number) {
  return mountSuspended(EditProjectPage, { route: `/projects/${id}/edit` })
}

describe('Editar projeto', () => {
  beforeEach(() => {
    useProjectsStore().items = []
    navigateTo.mockReset()
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:capa')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('abre o formulário preenchido com o projeto', async () => {
    const { id } = useProjectsStore().create(project)

    const page = await mountPage(id)

    expect(page.get('h1').text()).toBe('Editar projeto')
    expect((page.get('#name').element as HTMLInputElement).value).toBe('Projeto Iridium')
    expect((page.get('#client').element as HTMLInputElement).value).toBe('Clicksign')
    expect((page.get('#start-date').element as HTMLInputElement).value).toBe('2026-01-10')
    expect((page.get('#end-date').element as HTMLInputElement).value).toBe('2026-03-20')
  })
  it('volta para a listagem quando o projeto não existe', async () => {
    await mountPage(99)

    expect(navigateTo).toHaveBeenCalledWith('/', { replace: true })
  })
  it('salva as alterações mantendo o favorito e volta para a listagem', async () => {
    const store = useProjectsStore()
    const { id } = store.create(project)
    store.toggleFavorite(id)
    const page = await mountPage(id)

    await page.get('#name').setValue('Projeto Órion')
    await page.get('#client').setValue('Acme')
    await page.get('#end-date').setValue('2026-05-01')
    await page.get('form').trigger('submit')

    expect(store.find(id)).toMatchObject({
      ...project,
      name: 'Projeto Órion',
      client: 'Acme',
      endDate: '2026-05-01',
      favorite: true,
    })
    expect(navigateTo).toHaveBeenCalledWith('/')
  })
  it('habilita o salvar de início e desabilita com um campo inválido', async () => {
    const { id } = useProjectsStore().create(project)
    const page = await mountPage(id)
    const submit = page.get('button[type="submit"]')

    expect(submit.attributes('disabled')).toBeUndefined()

    await page.get('#name').setValue('Iridium')
    expect(submit.attributes('disabled')).toBeDefined()
  })

  it('mostra a capa atual e a mantém ao salvar sem mexer nela', async () => {
    const store = useProjectsStore()
    const { id } = store.create({ ...project, cover: new File(['capa'], 'capa.png', { type: 'image/png' }) })
    const page = await mountPage(id)

    expect(page.get('img[alt="Capa do projeto"]').attributes('src')).toBe('blob:capa')

    await page.get('form').trigger('submit')
    expect(store.find(id)?.coverUrl).toBe('blob:capa')
  })
})
