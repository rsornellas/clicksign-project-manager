import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { freshPinia, stubObjectUrls } from '../test/project-page'
import { mountApp } from '../test/app'

const project = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

describe('App', () => {
  beforeEach(() => {
    freshPinia()
    stubObjectUrls()
  })

  it('mostra o topo e a listagem com os projetos em /', async () => {
    const store = useProjectsStore()
    store.create(project)
    store.create({ ...project, name: 'Projeto Órion' })

    const app = await mountApp('/')

    expect(app.find('header').exists()).toBe(true)
    expect(app.get('h1').text()).toContain('Projetos')
    expect(app.get('h1').text()).toContain('(2)')
    expect(app.text()).toContain('Projeto Iridium')
    expect(app.text()).toContain('Projeto Órion')
  })

  it('mostra o estado vazio em / sem projetos', async () => {
    const app = await mountApp('/')

    expect(app.get('h1').text()).toBe('Nenhum projeto')
  })
})

describe('Remover projeto', () => {
  beforeEach(() => {
    freshPinia()
    stubObjectUrls()
  })

  function seed() {
    const store = useProjectsStore()
    store.create(project)
    store.create({ ...project, name: 'Projeto Órion' })
    return store
  }

  async function openRemoval(app: VueWrapper, index: number) {
    await app.findAll('button[aria-label="Opções do projeto"]')[index]!.trigger('click')
    const items = app.findAll('[role="menu"] [role="menuitem"]')
    await items.find(item => item.text() === 'Remover')!.trigger('click')
    await flushPromises()
  }

  it('abre o modal com o nome do projeto a partir do menu do card', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)

    expect(app.find('[role="menu"]').exists()).toBe(false)
    const dialog = app.get('[role="alertdialog"]')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.get('h2').text()).toBe('Remover projeto')
    expect(dialog.text()).toContain('Essa ação removerá definitivamente o projeto:')
    expect(dialog.text()).toContain('Projeto Órion')
  })

  function button(app: VueWrapper, text: string) {
    return app.get('[role="alertdialog"]').findAll('button').find(item => item.text() === text)!
  }

  async function closed(app: VueWrapper) {
    const dialog = app.get('[role="alertdialog"]').element as HTMLDialogElement
    await vi.waitFor(() => expect(dialog.open).toBe(false))
  }

  it('remove o projeto ao confirmar', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await button(app, 'Confirmar').trigger('click')
    await closed(app)

    expect(app.get('h1').text()).toContain('(1)')
    expect(app.text()).not.toContain('Projeto Órion')
    expect(app.text()).toContain('Projeto Iridium')
  })

  it('mantém o projeto ao cancelar', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await button(app, 'Cancelar').trigger('click')
    await closed(app)

    expect(app.get('h1').text()).toContain('(2)')
    expect(app.text()).toContain('Projeto Órion')
  })

  it('remove pelo card do resultado da busca', async () => {
    seed()
    const app = await mountApp('/busca?q=orion')

    await openRemoval(app, 0)
    expect(app.get('[role="alertdialog"]').text()).toContain('Projeto Órion')
    await button(app, 'Confirmar').trigger('click')
    await closed(app)

    expect(useProjectsStore().items.map(p => p.name)).toEqual(['Projeto Iridium'])
  })

  it('abre com o foco em Cancelar', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)

    expect(document.activeElement).toBe(button(app, 'Cancelar').element)
  })

  it('fecha no Esc sem remover e devolve o foco aos três pontos', async () => {
    seed()
    const app = await mountApp('/')
    const toggle = app.findAll('button[aria-label="Opções do projeto"]')[1]!

    await openRemoval(app, 1)
    await app.get('[role="alertdialog"]').trigger('cancel')
    await closed(app)

    expect(app.text()).toContain('Projeto Órion')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle.element)
  })

  it('leva o foco ao título da página depois de remover', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await button(app, 'Confirmar').trigger('click')
    await closed(app)

    expect(document.activeElement).toBe(app.get('h1').element)
  })

  it('fecha sem remover no clique no fundo, mas não no clique na caixa', async () => {
    seed()
    const app = await mountApp('/')
    const dialog = app.get('[role="alertdialog"]')

    await openRemoval(app, 1)
    await dialog.get('h2').trigger('click')
    await flushPromises()
    expect((dialog.element as HTMLDialogElement).open).toBe(true)

    await dialog.get('div[aria-hidden="true"]').trigger('click')
    await closed(app)

    expect(app.text()).toContain('Projeto Órion')
  })

  it('mostra o estado vazio ao remover o último projeto', async () => {
    useProjectsStore().create(project)
    const app = await mountApp('/')

    await openRemoval(app, 0)
    await button(app, 'Confirmar').trigger('click')
    await closed(app)

    expect(app.get('h1').text()).toBe('Nenhum projeto')
    expect(document.activeElement).toBe(app.get('h1').element)
  })

  it('continua no resultado da busca ao remover o último resultado', async () => {
    seed()
    const app = await mountApp('/busca?q=orion')

    await openRemoval(app, 0)
    await button(app, 'Confirmar').trigger('click')
    await closed(app)

    expect(useRoute().fullPath).toBe('/busca?q=orion')
    expect(app.get('h1').text()).toBe('Resultado da busca')
    expect(app.text()).toContain('Nenhum projeto encontrado')
    expect(document.activeElement).toBe(app.get('h1').element)
  })

  it('tira o favorito removido da lista filtrada, mantendo filtro e ordenação', async () => {
    const store = seed()
    const gama = store.create({ ...project, name: 'Gama Sul', startDate: '2026-05-01' })
    store.toggleFavorite(store.items[1]!.id)
    store.toggleFavorite(gama.id)
    store.favoritesOnly = true
    store.sort = 'recent'
    const app = await mountApp('/')
    const names = () => app.findAll('article h2').map(item => item.text())
    expect(names()).toEqual(['Gama Sul', 'Projeto Órion'])

    await openRemoval(app, 1)
    await button(app, 'Confirmar').trigger('click')
    await closed(app)

    expect(names()).toEqual(['Gama Sul'])
    expect(app.get('h1').text()).toContain('(2)')
    expect(store.favoritesOnly).toBe(true)
    expect(store.sort).toBe('recent')
  })
})
