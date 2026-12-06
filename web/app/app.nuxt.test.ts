import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { freshPinia, stubObjectUrls } from '../test/project-page'
import { mountApp } from '../test/app'

const project = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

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

const toggles = (app: VueWrapper) => app.findAll('button[aria-label="Opções do projeto"]')

describe('App', () => {
  it('mostra o topo e a listagem com os projetos em /', async () => {
    seed()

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

describe('Menu do card', () => {
  it('tem Editar e Remover e navega entre eles pelo teclado', async () => {
    seed()
    const app = await mountApp('/')
    const focused = () => document.activeElement?.textContent?.trim()

    await toggles(app)[0]!.trigger('keydown', { key: 'ArrowUp' })
    expect(app.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Editar',
      'Remover',
    ])
    expect(focused()).toBe('Remover')

    const menu = app.get('[role="menu"]')
    await menu.trigger('keydown', { key: 'ArrowDown' })
    expect(focused()).toBe('Editar')

    await menu.trigger('keydown', { key: 'ArrowUp' })
    expect(focused()).toBe('Remover')

    await menu.trigger('keydown', { key: 'Home' })
    expect(focused()).toBe('Editar')

    await menu.trigger('keydown', { key: 'End' })
    expect(focused()).toBe('Remover')
  })
})

describe('Remover projeto', () => {
  async function openRemoval(app: VueWrapper, index: number) {
    await toggles(app)[index]!.trigger('click')
    const items = app.findAll('[role="menu"] [role="menuitem"]')
    await items.find((item) => item.text() === 'Remover')!.trigger('click')
    await flushPromises()
  }

  function modalButton(app: VueWrapper, text: string) {
    return app
      .get('[role="alertdialog"]')
      .findAll('button')
      .find((item) => item.text() === text)!
  }

  async function waitModalClosed(app: VueWrapper) {
    const dialog = app.get('[role="alertdialog"]').element as HTMLDialogElement
    await vi.waitFor(() => expect(dialog.open).toBe(false))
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

  it('remove o projeto ao confirmar', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(app.get('h1').text()).toContain('(1)')
    expect(app.text()).not.toContain('Projeto Órion')
    expect(app.text()).toContain('Projeto Iridium')
  })

  it('mantém o projeto ao cancelar e devolve o foco aos três pontos', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await modalButton(app, 'Cancelar').trigger('click')
    await waitModalClosed(app)

    expect(app.get('h1').text()).toContain('(2)')
    expect(app.text()).toContain('Projeto Órion')
    expect(document.activeElement).toBe(toggles(app)[1]!.element)
  })

  it('remove pelo card do resultado da busca', async () => {
    seed()
    const app = await mountApp('/busca?q=orion')

    await openRemoval(app, 0)
    expect(app.get('[role="alertdialog"]').text()).toContain('Projeto Órion')
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(useProjectsStore().items.map((p) => p.name)).toEqual(['Projeto Iridium'])
  })

  it('abre com o foco em Cancelar', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)

    expect(document.activeElement).toBe(modalButton(app, 'Cancelar').element)
  })

  it('fecha no Esc sem remover e devolve o foco aos três pontos', async () => {
    seed()
    const app = await mountApp('/')
    const toggle = toggles(app)[1]!

    await openRemoval(app, 1)
    await app.get('[role="alertdialog"]').trigger('cancel')
    await waitModalClosed(app)

    expect(app.text()).toContain('Projeto Órion')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle.element)
  })

  it('leva o foco ao título da página depois de remover', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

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
    await waitModalClosed(app)

    expect(app.text()).toContain('Projeto Órion')
    expect(document.activeElement).toBe(toggles(app)[1]!.element)
  })

  it('mostra o estado vazio ao remover o último projeto', async () => {
    useProjectsStore().create(project)
    const app = await mountApp('/')

    await openRemoval(app, 0)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(app.get('h1').text()).toBe('Nenhum projeto')
    expect(document.activeElement).toBe(app.get('h1').element)
  })

  it('continua no resultado da busca ao remover o último resultado', async () => {
    seed()
    const app = await mountApp('/busca?q=orion')

    await openRemoval(app, 0)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(useRoute().fullPath).toBe('/busca?q=orion')
    expect(app.get('h1').text()).toBe('Resultado da busca')
    await vi.waitFor(() => expect(app.text()).toContain('Nenhum projeto encontrado'))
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
    const names = () => app.findAll('article h2').map((item) => item.text())
    expect(names()).toEqual(['Gama Sul', 'Projeto Órion'])

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(names()).toEqual(['Gama Sul'])
    expect(app.get('h1').text()).toContain('(2)')
    expect(store.favoritesOnly).toBe(true)
    expect(store.sort).toBe('recent')
  })
})

describe('Ordenação', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  const names = (app: VueWrapper) => app.findAll('article h2').map((item) => item.text())

  async function sortBy(app: VueWrapper, label: string) {
    await app.get('[role="combobox"]').trigger('click')
    const options = app.findAll('[role="option"]')
    await options.find((option) => option.text() === label)!.trigger('click')
  }

  it('desempata pela ordem de criação quando o nome é igual sem acento e caixa', async () => {
    const store = useProjectsStore()
    store.create({ ...project, name: 'Ação' })
    store.create({ ...project, name: 'acao' })
    const app = await mountApp('/')

    expect(names(app)).toEqual(['Ação', 'acao'])
  })

  it('desempata pelo nome quando a data de início é igual', async () => {
    const store = useProjectsStore()
    store.create({ ...project, name: 'Zeta' })
    store.create({ ...project, name: 'alfa' })
    store.create({ ...project, name: 'Alfa' })
    const app = await mountApp('/')

    await sortBy(app, 'Iniciados mais recentes')

    expect(names(app)).toEqual(['alfa', 'Alfa', 'Zeta'])
  })

  it('reposiciona o projeto editado mantendo o desempate', async () => {
    const store = useProjectsStore()
    const zeta = store.create({ ...project, name: 'Zeta', startDate: '2026-03-01' })
    store.create({ ...project, name: 'Alfa' })
    store.create({ ...project, name: 'Gama', startDate: '2026-02-01' })
    const app = await mountApp('/')
    await sortBy(app, 'Iniciados mais recentes')
    expect(names(app)).toEqual(['Zeta', 'Gama', 'Alfa'])

    store.update(zeta.id, { startDate: project.startDate })
    await flushPromises()

    expect(names(app)).toEqual(['Gama', 'Alfa', 'Zeta'])
  })

  it('desempata pelo prazo igual por nome e depois pela ordem de criação', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    const store = useProjectsStore()
    store.create({ ...project, name: 'Zeta', endDate: '2026-02-01' })
    store.create({ ...project, name: 'beta', endDate: '2026-02-01' })
    store.create({ ...project, name: 'Beta', endDate: '2026-02-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    expect(names(app)).toEqual(['beta', 'Beta', 'Zeta'])
  })

  it('mostra os encerrados no fim, do mais recente para o mais antigo', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    const store = useProjectsStore()
    store.create({ ...project, name: 'Encerrado há um ano', endDate: '2025-01-15' })
    store.create({ ...project, name: 'Ativo distante', endDate: '2026-03-01' })
    store.create({ ...project, name: 'Encerrado ontem', endDate: '2026-01-14' })
    store.create({ ...project, name: 'Ativo próximo', endDate: '2026-02-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    expect(names(app)).toEqual([
      'Ativo próximo',
      'Ativo distante',
      'Encerrado ontem',
      'Encerrado há um ano',
    ])
  })

  it('desempata os encerrados com o mesmo prazo pelo nome', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    const store = useProjectsStore()
    store.create({ ...project, name: 'Zeta', endDate: '2026-01-01' })
    store.create({ ...project, name: 'Alfa', endDate: '2026-01-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    expect(names(app)).toEqual(['Alfa', 'Zeta'])
  })

  it('trata o prazo de hoje como não encerrado', async () => {
    vi.setSystemTime(new Date(2026, 0, 15, 23, 59))
    const store = useProjectsStore()
    store.create({ ...project, name: 'Encerrado ontem', endDate: '2026-01-14' })
    store.create({ ...project, name: 'Termina amanhã', endDate: '2026-01-16' })
    store.create({ ...project, name: 'Termina hoje', endDate: '2026-01-15' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    expect(names(app)).toEqual(['Termina hoje', 'Termina amanhã', 'Encerrado ontem'])
  })

  it('mantém a ordenação com o filtro de favoritos ligado', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    const store = useProjectsStore()
    const antigo = store.create({ ...project, name: 'Encerrado há um ano', endDate: '2025-01-15' })
    store.create({ ...project, name: 'Ativo sem favorito', endDate: '2026-02-01' })
    const ontem = store.create({ ...project, name: 'Encerrado ontem', endDate: '2026-01-14' })
    const ativo = store.create({ ...project, name: 'Ativo', endDate: '2026-03-01' })
    for (const item of [antigo, ontem, ativo]) store.toggleFavorite(item.id)
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')
    await app.get('[role="switch"]').trigger('click')

    await vi.waitFor(() =>
      expect(names(app)).toEqual(['Ativo', 'Encerrado ontem', 'Encerrado há um ano']),
    )
  })
})

describe('Favoritos', () => {
  const star = (app: VueWrapper, name: string) => app.get(`button[aria-label="Favoritar ${name}"]`)
  const filled = (app: VueWrapper, name: string) =>
    star(app, name).find('path[fill="var(--color-accent)"]').exists()
  const favoritesSwitch = (app: VueWrapper) => app.get('[role="switch"]')
  const names = (app: VueWrapper) => app.findAll('article h2').map((item) => item.text())
  const link = (app: VueWrapper, text: string) =>
    app.findAll('a').find((item) => item.text() === text)!

  it('alterna o Favorito pela estrela sem mudar o rótulo', async () => {
    seed()
    const app = await mountApp('/')

    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')

    await star(app, 'Projeto Iridium').trigger('click')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')

    await star(app, 'Projeto Iridium').trigger('click')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')
  })

  it('favorita só o Projeto da estrela clicada', async () => {
    seed()
    const app = await mountApp('/')

    await star(app, 'Projeto Iridium').trigger('click')

    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(star(app, 'Projeto Órion').attributes('aria-pressed')).toBe('false')
  })

  it('preenche a estrela só no Favorito', async () => {
    seed()
    const app = await mountApp('/')

    await star(app, 'Projeto Iridium').trigger('click')

    expect(filled(app, 'Projeto Iridium')).toBe(true)
    expect(filled(app, 'Projeto Órion')).toBe(false)
  })

  it('mostra só os Favoritos com o filtro ligado e todos ao desligar', async () => {
    seed()
    const app = await mountApp('/')
    await star(app, 'Projeto Órion').trigger('click')

    await favoritesSwitch(app).trigger('click')
    expect(favoritesSwitch(app).attributes('aria-checked')).toBe('true')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))

    await favoritesSwitch(app).trigger('click')
    expect(favoritesSwitch(app).attributes('aria-checked')).toBe('false')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion']))
  })

  it('liga o filtro pelo texto "Apenas Favoritos"', async () => {
    seed()
    const app = await mountApp('/')
    await star(app, 'Projeto Iridium').trigger('click')
    const label = favoritesSwitch(app).element.closest('label')!

    expect(label.textContent?.trim()).toBe('Apenas Favoritos')

    label.click()
    await flushPromises()
    expect(favoritesSwitch(app).attributes('aria-checked')).toBe('true')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium']))
  })

  it('tira o card ao desfavoritar com o filtro ligado', async () => {
    seed()
    const app = await mountApp('/')
    await star(app, 'Projeto Iridium').trigger('click')
    await star(app, 'Projeto Órion').trigger('click')
    await favoritesSwitch(app).trigger('click')

    await star(app, 'Projeto Iridium').trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
  })

  it('mostra "Nenhum projeto encontrado" com o filtro ligado e nenhum Favorito', async () => {
    seed()
    const app = await mountApp('/')

    await favoritesSwitch(app).trigger('click')

    await vi.waitFor(() => expect(app.text()).toContain('Nenhum projeto encontrado'))
    expect(names(app)).toEqual([])
  })

  it('conta todos os Projetos com o filtro ligado', async () => {
    seed()
    const app = await mountApp('/')
    await star(app, 'Projeto Iridium').trigger('click')

    await favoritesSwitch(app).trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium']))
    expect(app.get('h1').text()).toContain('(2)')
  })

  it('mantém o filtro ao ir para "Novo projeto" e voltar', async () => {
    seed()
    const app = await mountApp('/')
    await star(app, 'Projeto Órion').trigger('click')
    await favoritesSwitch(app).trigger('click')

    await link(app, 'Novo projeto').trigger('click')
    await vi.waitFor(() => expect(app.get('h1').text()).toBe('Novo projeto'))

    await link(app, 'Voltar').trigger('click')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
    expect(favoritesSwitch(app).attributes('aria-checked')).toBe('true')
  })

  it('alterna o Favorito no resultado da Busca sem tirar o card', async () => {
    seed()
    const app = await mountApp('/busca?q=projeto')

    await star(app, 'Projeto Iridium').trigger('click')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion'])

    await star(app, 'Projeto Iridium').trigger('click')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')
    expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion'])
  })

  it('leva o Favorito marcado na Busca para a listagem', async () => {
    seed()
    const app = await mountApp('/busca?q=projeto')

    await star(app, 'Projeto Iridium').trigger('click')
    await link(app, 'Voltar').trigger('click')

    await vi.waitFor(() => expect(app.find('[role="switch"]').exists()).toBe(true))
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(star(app, 'Projeto Órion').attributes('aria-pressed')).toBe('false')
  })

  it('mostra na lista filtrada o Projeto favoritado na Busca', async () => {
    seed()
    const app = await mountApp('/')
    await favoritesSwitch(app).trigger('click')
    await vi.waitFor(() => expect(names(app)).toEqual([]))

    await useRouter().push('/busca?q=projeto')
    await vi.waitFor(() => expect(app.get('h1').text()).toBe('Resultado da busca'))
    await star(app, 'Projeto Órion').trigger('click')
    await link(app, 'Voltar').trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
    expect(favoritesSwitch(app).attributes('aria-checked')).toBe('true')
  })

  it('tira da lista filtrada o Projeto desfavoritado na Busca', async () => {
    seed()
    const app = await mountApp('/')
    await star(app, 'Projeto Iridium').trigger('click')
    await star(app, 'Projeto Órion').trigger('click')
    await favoritesSwitch(app).trigger('click')

    await useRouter().push('/busca?q=projeto')
    await vi.waitFor(() => expect(app.get('h1').text()).toBe('Resultado da busca'))
    await star(app, 'Projeto Iridium').trigger('click')
    await link(app, 'Voltar').trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
  })
})
