import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { freshPinia, stubObjectUrls } from '../test/project-page'
import { mountApp } from '../test/app'
import { getByRole, queryByRole } from '../test/queries'
import { fakeApi } from '../test/fake-api'
import { stubIntersectionObserver } from '../test/intersection'

const project = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

let api: ReturnType<typeof fakeApi>

beforeEach(() => {
  freshPinia()
  stubObjectUrls()
  api = fakeApi()
})

function seed(...extra: Parameters<typeof api.seed>) {
  api.seed(project, { ...project, name: 'Projeto Órion' }, ...extra)
  return useProjectsStore()
}

const toggles = (app: VueWrapper) => app.findAll('button[aria-label="Opções do projeto"]')
const names = (app: VueWrapper) => app.findAll('article h2').map((item) => item.text())
const favoritesSwitch = (app: VueWrapper) => getByRole(app, 'switch', 'Apenas Favoritos')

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

  it('conta o total da API, não só a primeira página', async () => {
    api.seed(...Array.from({ length: 25 }, (_, i) => ({ name: `Projeto ${100 + i}` })))

    const app = await mountApp('/')

    expect(app.get('h1').text()).toContain('(25)')
    expect(names(app)).toHaveLength(20)
  })

  it('mostra um aviso quando a listagem falha', async () => {
    api.failWith('list', 500)

    const app = await mountApp('/')

    expect(app.get('[role="alert"]').text()).toBe('Não foi possível carregar os projetos.')
    expect(app.text()).not.toContain('Nenhum projeto')
  })

  it('mostra a Capa padrão quando a imagem da Capa não carrega', async () => {
    api.seed({ ...project, coverUrl: 'https://s3.test/covers/quebrada.png' })

    const app = await mountApp('/')
    const cover = app.get('article img')
    expect(cover.attributes('src')).toBe('https://s3.test/covers/quebrada.png')

    await cover.trigger('error')

    expect(app.get('article img').attributes('src')).toBe('/images/cover-placeholder.png')
  })

  it('mantém o Projeto criado depois de recarregar a página', async () => {
    const app = await mountApp('/projects/new')
    await app.get('#name').setValue('Projeto Iridium')
    await app.get('#client').setValue('Clicksign')
    await app.get('#start-date').setValue('2026-01-10')
    await app.get('#end-date').setValue('2026-03-20')
    await app.get('form').trigger('submit')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium']))
    expect(app.get('h1').text()).toContain('(1)')
    app.unmount()

    freshPinia()
    const reloaded = await mountApp('/')

    expect(names(reloaded)).toEqual(['Projeto Iridium'])
  })
})

describe('Scroll infinito', () => {
  async function sortBy(app: VueWrapper, label: string) {
    await app.get('[role="combobox"]').trigger('click')
    const options = app.findAll('[role="option"]')
    await options.find((option) => option.text() === label)!.trigger('click')
  }

  let sentinel: ReturnType<typeof stubIntersectionObserver>

  beforeEach(() => {
    sentinel = stubIntersectionObserver()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const many = (count: number, extra = {}) =>
    Array.from({ length: count }, (_, i) => ({ ...project, name: `Projeto ${100 + i}`, ...extra }))

  it('carrega a próxima página quando o fim da grade aparece', async () => {
    api.seed(...many(25))
    const app = await mountApp('/')
    expect(names(app)).toHaveLength(20)

    await sentinel.reveal()

    await vi.waitFor(() => expect(names(app)).toHaveLength(25))
    expect(names(app).at(-1)).toBe('Projeto 124')
  })

  it('não pede mais nada depois da última página', async () => {
    api.seed(...many(25))
    const app = await mountApp('/')
    await sentinel.reveal()
    await vi.waitFor(() => expect(names(app)).toHaveLength(25))
    const requests = api.lists.length

    await sentinel.reveal()

    expect(api.lists).toHaveLength(requests)
  })

  it('pagina com o filtro e a Ordenação escolhidos', async () => {
    api.seed(...many(22, { favorite: true }), ...many(3))
    const store = useProjectsStore()
    store.favoritesOnly = true
    store.sort = 'recent'
    const app = await mountApp('/')

    await sentinel.reveal()

    await vi.waitFor(() => expect(names(app)).toHaveLength(22))
    expect(api.lists.at(-1)).toMatchObject({ sort: 'recent', favorite: 'true' })
  })

  it('não usa o cursor da lista anterior enquanto a nova não chega', async () => {
    api.seed(
      ...['Alfa Um', 'Alfa Dois', 'Alfa Três'].map((name) => ({ ...project, name })),
      ...many(22, { favorite: true }),
    )
    const app = await mountApp('/')
    const releaseFirstPage = api.holdNextList()
    const releaseNextPage = api.holdNextList()

    await favoritesSwitch(app).trigger('click')
    await sentinel.reveal()
    releaseFirstPage()
    await flushPromises()
    releaseNextPage()
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(names(app)).toEqual(many(20).map((item) => item.name))
  })

  it('carrega a próxima página da lista nova quando o fim da grade continua na tela', async () => {
    api.seed(...many(45))
    const app = await mountApp('/')
    api.failWith('list', 500)
    sentinel.stayVisible()
    await sentinel.reveal()
    api.recover('list')

    await sortBy(app, 'Iniciados mais recentes')

    await vi.waitFor(() => expect(names(app).length).toBeGreaterThan(20))
  })

  it('não avisa quando a próxima página falha e tenta de novo depois', async () => {
    api.seed(...many(25))
    const app = await mountApp('/')
    api.failWith('list', 500)

    await sentinel.reveal()
    expect(names(app)).toHaveLength(20)
    expect(app.find('[role="alert"]').exists()).toBe(false)

    api.recover('list')
    await sentinel.reveal()
    await vi.waitFor(() => expect(names(app)).toHaveLength(25))
  })
})

describe('Troca de Ordenação e filtro', () => {
  async function sortBy(app: VueWrapper, label: string) {
    await app.get('[role="combobox"]').trigger('click')
    const options = app.findAll('[role="option"]')
    await options.find((option) => option.text() === label)!.trigger('click')
  }

  it('mantém a lista atual até a nova chegar', async () => {
    api.seed({ ...project, name: 'Alfa Sul', startDate: '2026-01-01' })
    api.seed({ ...project, name: 'Beta Sul', startDate: '2026-02-01' })
    const app = await mountApp('/')
    const release = api.holdNextList()

    await sortBy(app, 'Iniciados mais recentes')
    await flushPromises()
    expect(names(app)).toEqual(['Alfa Sul', 'Beta Sul'])

    release()
    await vi.waitFor(() => expect(names(app)).toEqual(['Beta Sul', 'Alfa Sul']))
  })

  it('ignora a resposta de uma escolha anterior que chega depois', async () => {
    vi.setSystemTime(new Date(Date.UTC(2026, 0, 15)))
    api.seed({ ...project, name: 'Alfa Sul', startDate: '2026-01-01', endDate: '2026-03-01' })
    api.seed({ ...project, name: 'Beta Sul', startDate: '2026-01-05', endDate: '2026-02-01' })
    api.seed({ ...project, name: 'Gama Sul', startDate: '2026-01-10', endDate: '2026-04-01' })
    const app = await mountApp('/')
    const release = api.holdNextList()

    await sortBy(app, 'Iniciados mais recentes')
    await sortBy(app, 'Prazo mais próximo')
    await vi.waitFor(() => expect(names(app)).toEqual(['Beta Sul', 'Alfa Sul', 'Gama Sul']))
    release()
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(names(app)).toEqual(['Beta Sul', 'Alfa Sul', 'Gama Sul'])
    vi.useRealTimers()
  })
})

describe('Recarga depois de salvar', () => {
  async function createProject(app: VueWrapper, name: string) {
    await useRouter().push('/projects/new')
    await vi.waitFor(() => expect(app.get('h1').text()).toBe('Novo projeto'))
    await app.get('#name').setValue(name)
    await app.get('#client').setValue('Clicksign')
    await app.get('#start-date').setValue('2026-01-10')
    await app.get('#end-date').setValue('2026-03-20')
    await app.get('form').trigger('submit')
  }

  it('recarrega a listagem do início depois de criar', async () => {
    seed()
    const app = await mountApp('/')
    api.seed({ ...project, name: 'Projeto Alfa' })

    await createProject(app, 'Projeto Beta')

    await vi.waitFor(() =>
      expect(names(app)).toEqual([
        'Projeto Alfa',
        'Projeto Beta',
        'Projeto Iridium',
        'Projeto Órion',
      ]),
    )
    expect(app.get('h1').text()).toContain('(4)')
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

  it('não traz de volta o projeto removido depois de recarregar a página', async () => {
    seed()
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)
    app.unmount()

    freshPinia()
    const reloaded = await mountApp('/')

    expect(names(reloaded)).toEqual(['Projeto Iridium'])
    expect(reloaded.get('h1').text()).toContain('(1)')
  })

  it('mantém o modal e o projeto quando a API falha e avisa', async () => {
    seed()
    api.failWith('remove', 500)
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await flushPromises()

    const dialog = app.get('[role="alertdialog"]')
    expect((dialog.element as HTMLDialogElement).open).toBe(true)
    expect(dialog.get('[role="alert"]').text()).toBe(
      'Não foi possível remover o projeto. Tente novamente.',
    )
    expect(modalButton(app, 'Confirmar').attributes('aria-disabled')).toBe('false')
    expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion'])
    expect(app.get('h1').text()).toContain('(2)')

    await modalButton(app, 'Cancelar').trigger('click')
    await waitModalClosed(app)
    expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion'])
  })

  it('limpa o aviso de falha ao abrir o modal de novo', async () => {
    seed()
    api.failWith('remove', 500)
    const app = await mountApp('/')
    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await flushPromises()
    await modalButton(app, 'Cancelar').trigger('click')
    await waitModalClosed(app)

    await openRemoval(app, 0)

    expect(app.get('[role="alertdialog"]').find('[role="alert"]').exists()).toBe(false)
  })

  it('tira o projeto da tela quando a API diz que ele já não existe', async () => {
    seed()
    api.failWith('remove', 404, { error: 'not_found' })
    const app = await mountApp('/')

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(names(app)).toEqual(['Projeto Iridium'])
    expect(app.get('h1').text()).toContain('(1)')
  })

  it('bloqueia o modal enquanto a API não responde e manda um pedido só', async () => {
    seed()
    const app = await mountApp('/')
    const dialog = app.get('[role="alertdialog"]')

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    expect(modalButton(app, 'Confirmar').attributes('aria-disabled')).toBe('true')
    await modalButton(app, 'Confirmar').trigger('click')
    await modalButton(app, 'Cancelar').trigger('click')
    await dialog.trigger('cancel')
    await dialog.get('div[aria-hidden="true"]').trigger('click')
    expect(app.text()).toContain('Essa ação removerá definitivamente o projeto:')

    await waitModalClosed(app)
    expect(api.removals).toBe(1)
    expect(names(app)).toEqual(['Projeto Iridium'])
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
    const app = await mountApp('/busca?q=projeto')

    await openRemoval(app, 1)
    expect(app.get('[role="alertdialog"]').text()).toContain('Projeto Órion')
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium']))
    expect(api.projects.map((p) => p.name)).toEqual(['Projeto Iridium'])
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
    api.seed(project)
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
    const store = seed({ ...project, name: 'Gama Sul', startDate: '2026-05-01', favorite: true })
    api.projects[1]!.favorite = true
    store.favoritesOnly = true
    store.sort = 'recent'
    const app = await mountApp('/')
    expect(names(app)).toEqual(['Gama Sul', 'Projeto Órion'])

    await openRemoval(app, 1)
    await modalButton(app, 'Confirmar').trigger('click')
    await waitModalClosed(app)

    expect(names(app)).toEqual(['Gama Sul'])
    expect(app.get('h1').text()).toContain('(2)')
    expect(store.favoritesOnly).toBe(true)
    expect(store.sort).toBe('recent')
  })
})

describe('Ordenação', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  async function sortBy(app: VueWrapper, label: string) {
    await app.get('[role="combobox"]').trigger('click')
    const options = app.findAll('[role="option"]')
    await options.find((option) => option.text() === label)!.trigger('click')
  }

  it('desempata pela ordem de criação quando o nome é igual sem acento e caixa', async () => {
    api.seed({ ...project, name: 'Ação' })
    api.seed({ ...project, name: 'acao' })
    const app = await mountApp('/')

    expect(names(app)).toEqual(['Ação', 'acao'])
  })

  it('desempata pelo nome quando a data de início é igual', async () => {
    api.seed({ ...project, name: 'Zeta' })
    api.seed({ ...project, name: 'alfa' })
    api.seed({ ...project, name: 'Alfa' })
    const app = await mountApp('/')

    await sortBy(app, 'Iniciados mais recentes')

    await vi.waitFor(() => expect(names(app)).toEqual(['alfa', 'Alfa', 'Zeta']))
  })

  it('reposiciona o projeto editado mantendo o desempate', async () => {
    const [zeta] = api.seed({ ...project, name: 'Zeta Norte', startDate: '2026-03-01' })
    api.seed({ ...project, name: 'Alfa Sul' })
    api.seed({ ...project, name: 'Gama Leste', startDate: '2026-02-01' })
    const app = await mountApp('/')
    await sortBy(app, 'Iniciados mais recentes')
    await vi.waitFor(() => expect(names(app)).toEqual(['Zeta Norte', 'Gama Leste', 'Alfa Sul']))

    await useRouter().push(`/projects/${zeta!.id}/edit`)
    await vi.waitFor(() =>
      expect((app.find('#name').element as HTMLInputElement | undefined)?.value).toBe('Zeta Norte'),
    )
    await app.get('#start-date').setValue(project.startDate)
    await app.get('form').trigger('submit')

    await vi.waitFor(() => expect(names(app)).toEqual(['Gama Leste', 'Alfa Sul', 'Zeta Norte']))
  })

  it('desempata pelo prazo igual por nome e depois pela ordem de criação', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    api.seed({ ...project, name: 'Zeta', endDate: '2026-02-01' })
    api.seed({ ...project, name: 'beta', endDate: '2026-02-01' })
    api.seed({ ...project, name: 'Beta', endDate: '2026-02-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    await vi.waitFor(() => expect(names(app)).toEqual(['beta', 'Beta', 'Zeta']))
  })

  it('pede a Ordenação à API, além da primeira página', async () => {
    api.seed(...Array.from({ length: 24 }, (_, i) => ({ ...project, name: `Projeto ${100 + i}` })))
    api.seed({ ...project, name: 'Zeta', startDate: '2026-06-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Iniciados mais recentes')

    await vi.waitFor(() => expect(names(app)[0]).toBe('Zeta'))
    expect(names(app)).toHaveLength(20)
  })

  it('mostra os encerrados no fim, do mais recente para o mais antigo', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    api.seed({ ...project, name: 'Encerrado há um ano', endDate: '2025-01-15' })
    api.seed({ ...project, name: 'Ativo distante', endDate: '2026-03-01' })
    api.seed({ ...project, name: 'Encerrado ontem', endDate: '2026-01-14' })
    api.seed({ ...project, name: 'Ativo próximo', endDate: '2026-02-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    await vi.waitFor(() =>
      expect(names(app)).toEqual([
        'Ativo próximo',
        'Ativo distante',
        'Encerrado ontem',
        'Encerrado há um ano',
      ]),
    )
  })

  it('desempata os encerrados com o mesmo prazo pelo nome', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    api.seed({ ...project, name: 'Zeta', endDate: '2026-01-01' })
    api.seed({ ...project, name: 'Alfa', endDate: '2026-01-01' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    await vi.waitFor(() => expect(names(app)).toEqual(['Alfa', 'Zeta']))
  })

  it('trata o prazo de hoje como não encerrado', async () => {
    vi.setSystemTime(new Date(Date.UTC(2026, 0, 15, 23, 59)))
    api.seed({ ...project, name: 'Encerrado ontem', endDate: '2026-01-14' })
    api.seed({ ...project, name: 'Termina amanhã', endDate: '2026-01-16' })
    api.seed({ ...project, name: 'Termina hoje', endDate: '2026-01-15' })
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')

    await vi.waitFor(() =>
      expect(names(app)).toEqual(['Termina hoje', 'Termina amanhã', 'Encerrado ontem']),
    )
  })

  it('mantém a ordenação com o filtro de favoritos ligado', async () => {
    vi.setSystemTime(new Date(2026, 0, 15))
    api.seed(
      { ...project, name: 'Encerrado há um ano', endDate: '2025-01-15', favorite: true },
      { ...project, name: 'Ativo sem favorito', endDate: '2026-02-01' },
      { ...project, name: 'Encerrado ontem', endDate: '2026-01-14', favorite: true },
      { ...project, name: 'Ativo', endDate: '2026-03-01', favorite: true },
    )
    const app = await mountApp('/')

    await sortBy(app, 'Prazo mais próximo')
    await favoritesSwitch(app).trigger('click')

    await vi.waitFor(() =>
      expect(names(app)).toEqual(['Ativo', 'Encerrado ontem', 'Encerrado há um ano']),
    )
  })
})

describe('Favoritos', () => {
  const star = (app: VueWrapper, name: string) => getByRole(app, 'button', `Favoritar ${name}`)
  const starFilled = (app: VueWrapper, name: string) =>
    star(app, name).find('path[fill="var(--color-accent)"]').exists()
  const link = (app: VueWrapper, name: string) => getByRole(app, 'link', name)

  async function toggleStar(app: VueWrapper, name: string) {
    await star(app, name).trigger('click')
    await vi.waitFor(() =>
      expect(queryByRole(app, 'button', `Favoritar ${name}`)?.attributes('aria-disabled')).not.toBe(
        'true',
      ),
    )
  }

  async function goToSearch(app: VueWrapper) {
    await useRouter().push('/busca?q=projeto')
    await vi.waitFor(() => expect(app.get('h1').text()).toBe('Resultado da busca'))
  }

  it('alterna o Favorito pela estrela sem mudar o rótulo', async () => {
    seed()
    const app = await mountApp('/')

    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')

    await toggleStar(app, 'Projeto Iridium')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')

    await toggleStar(app, 'Projeto Iridium')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')
  })

  it('favorita só o Projeto da estrela clicada', async () => {
    seed()
    const app = await mountApp('/')

    await toggleStar(app, 'Projeto Iridium')

    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(star(app, 'Projeto Órion').attributes('aria-pressed')).toBe('false')
  })

  it('preenche a estrela só no Favorito', async () => {
    seed()
    const app = await mountApp('/')

    await toggleStar(app, 'Projeto Iridium')

    expect(starFilled(app, 'Projeto Iridium')).toBe(true)
    expect(starFilled(app, 'Projeto Órion')).toBe(false)
  })

  it('mostra só os Favoritos com o filtro ligado e todos ao desligar', async () => {
    seed()
    const app = await mountApp('/')
    await toggleStar(app, 'Projeto Órion')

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
    await toggleStar(app, 'Projeto Iridium')
    favoritesSwitch(app).element.closest('label')!.click()
    await flushPromises()
    expect(favoritesSwitch(app).attributes('aria-checked')).toBe('true')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium']))
  })

  it('tira o card ao desfavoritar com o filtro ligado', async () => {
    seed({ ...project, name: 'Projeto Zeta' })
    const app = await mountApp('/')
    await toggleStar(app, 'Projeto Iridium')
    await toggleStar(app, 'Projeto Órion')
    await favoritesSwitch(app).trigger('click')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion']))

    await toggleStar(app, 'Projeto Iridium')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
  })

  it('guarda o Favorito na API', async () => {
    seed()
    const app = await mountApp('/')

    await toggleStar(app, 'Projeto Iridium')

    await vi.waitFor(() => expect(api.projects[0]?.favorite).toBe(true))
    await vi.waitFor(() =>
      expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true'),
    )
  })

  it('bloqueia a estrela enquanto a API não responde e manda um pedido só', async () => {
    seed()
    const app = await mountApp('/')

    await star(app, 'Projeto Iridium').trigger('click')
    expect(star(app, 'Projeto Iridium').attributes('aria-disabled')).toBe('true')
    await star(app, 'Projeto Iridium').trigger('click')

    await vi.waitFor(() =>
      expect(star(app, 'Projeto Iridium').attributes('aria-disabled')).toBe('false'),
    )
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(api.updates).toBe(1)
  })

  it('mantém a estrela como estava quando a API falha', async () => {
    seed()
    api.failWith('update', 500)
    const app = await mountApp('/')

    await toggleStar(app, 'Projeto Iridium')

    await vi.waitFor(() =>
      expect(star(app, 'Projeto Iridium').attributes('aria-disabled')).toBe('false'),
    )
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')
  })

  it('pede os Favoritos à API, além da primeira página', async () => {
    api.seed(...Array.from({ length: 24 }, (_, i) => ({ ...project, name: `Projeto ${100 + i}` })))
    api.seed({ ...project, name: 'Zeta', favorite: true })
    const app = await mountApp('/')

    await favoritesSwitch(app).trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Zeta']))
    expect(app.get('h1').text()).toContain('(25)')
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
    await toggleStar(app, 'Projeto Iridium')

    await favoritesSwitch(app).trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Iridium']))
    expect(app.get('h1').text()).toContain('(2)')
  })

  it('mantém o filtro ao ir para "Novo projeto" e voltar', async () => {
    seed()
    const app = await mountApp('/')
    await toggleStar(app, 'Projeto Órion')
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

    await toggleStar(app, 'Projeto Iridium')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion'])

    await toggleStar(app, 'Projeto Iridium')
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('false')
    expect(names(app)).toEqual(['Projeto Iridium', 'Projeto Órion'])
  })

  it('leva o Favorito marcado na Busca para a listagem', async () => {
    seed()
    const app = await mountApp('/busca?q=projeto')

    await toggleStar(app, 'Projeto Iridium')
    await link(app, 'Voltar').trigger('click')

    await vi.waitFor(() => expect(queryByRole(app, 'switch', 'Apenas Favoritos')).toBeDefined())
    expect(star(app, 'Projeto Iridium').attributes('aria-pressed')).toBe('true')
    expect(star(app, 'Projeto Órion').attributes('aria-pressed')).toBe('false')
  })

  it('mostra na lista filtrada o Projeto favoritado na Busca', async () => {
    seed()
    const app = await mountApp('/')

    await goToSearch(app)
    await toggleStar(app, 'Projeto Órion')
    await link(app, 'Voltar').trigger('click')
    await vi.waitFor(() => expect(queryByRole(app, 'switch', 'Apenas Favoritos')).toBeDefined())
    await favoritesSwitch(app).trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
  })

  it('tira da lista filtrada o Projeto desfavoritado na Busca', async () => {
    seed()
    const app = await mountApp('/')
    await toggleStar(app, 'Projeto Iridium')
    await toggleStar(app, 'Projeto Órion')
    await favoritesSwitch(app).trigger('click')

    await goToSearch(app)
    await toggleStar(app, 'Projeto Iridium')
    await link(app, 'Voltar').trigger('click')

    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
  })
})

describe('Resultado da Busca', () => {
  let sentinel: ReturnType<typeof stubIntersectionObserver>

  beforeEach(() => {
    sentinel = stubIntersectionObserver()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  const many = (prefix: string, count: number) =>
    Array.from({ length: count }, (_, i) => ({ ...project, name: `${prefix} ${100 + i}` }))

  it('busca na API e acha o Projeto que a listagem ainda não carregou', async () => {
    api.seed(...many('Alfa', 25), { ...project, name: 'Zeta Órion' })

    const app = await mountApp('/busca?q=orion')

    await vi.waitFor(() => expect(names(app)).toEqual(['Zeta Órion']))
    expect(api.lists.at(-1)).toMatchObject({ q: 'orion' })
  })

  async function search(app: VueWrapper, term: string) {
    await useRouter().push(`/busca?q=${term}`)
    await vi.waitFor(() => expect(app.get('h1').text()).toBe('Resultado da busca'))
  }

  async function back(app: VueWrapper) {
    await getByRole(app, 'link', 'Voltar').trigger('click')
    await vi.waitFor(() => expect(queryByRole(app, 'switch', 'Apenas Favoritos')).toBeDefined())
  }

  it('carrega mais resultados quando o fim da grade aparece', async () => {
    api.seed(...many('Órion', 25))
    const app = await mountApp('/busca?q=orion')
    expect(names(app)).toHaveLength(20)

    await sentinel.reveal()

    await vi.waitFor(() => expect(names(app)).toHaveLength(25))
    expect(api.lists.at(-1)).toMatchObject({ q: 'orion' })
  })

  it('mostra um aviso quando a Busca falha', async () => {
    api.failWith('list', 500)

    const app = await mountApp('/busca?q=orion')

    expect(app.get('[role="alert"]').text()).toBe('Não foi possível carregar os projetos.')
    expect(app.text()).not.toContain('Nenhum projeto encontrado')
  })

  it('ignora o resultado de um termo anterior que chega depois', async () => {
    api.seed(
      { ...project, name: 'Projeto Alfa' },
      { ...project, name: 'Projeto Órion' },
      { ...project, name: 'Projeto Zeta' },
    )
    const app = await mountApp('/busca?q=alfa')
    const release = api.holdNextList()

    await useRouter().push('/busca?q=zeta')
    await useRouter().push('/busca?q=orion')
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Órion']))
    release()
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(names(app)).toEqual(['Projeto Órion'])
  })

  it('destaca o resultado na tela com o termo que o gerou até o novo chegar', async () => {
    api.seed({ ...project, name: 'Projeto Órion' }, { ...project, name: 'Projeto Zeta' })
    const app = await mountApp('/busca?q=orion')
    const release = api.holdNextList()
    const marks = () => app.findAll('article mark').map((item) => item.text())

    await useRouter().push('/busca?q=zeta')
    await flushPromises()

    expect(names(app)).toEqual(['Projeto Órion'])
    expect(marks()).toEqual(['Órion'])

    release()
    await vi.waitFor(() => expect(names(app)).toEqual(['Projeto Zeta']))
    expect(marks()).toEqual(['Zeta'])
  })

  it('volta para a listagem sem pedir de novo à API', async () => {
    api.seed({ ...project, name: 'Projeto Órion' })
    const app = await mountApp('/')
    await search(app, 'orion')
    const requests = api.lists.length

    await back(app)

    expect(names(app)).toEqual(['Projeto Órion'])
    expect(api.lists.length).toBe(requests)
  })

  it('mostra na lista filtrada o Favorito marcado na Busca fora da página carregada', async () => {
    api.seed(...many('Alfa', 25), { ...project, name: 'Zeta Órion' })
    const app = await mountApp('/')
    await getByRole(app, 'switch', 'Apenas Favoritos').trigger('click')
    await vi.waitFor(() => expect(app.text()).toContain('Nenhum projeto encontrado'))

    await search(app, 'orion')
    await getByRole(app, 'button', 'Favoritar Zeta Órion').trigger('click')
    await vi.waitFor(() => expect(api.projects.at(-1)!.favorite).toBe(true))
    await back(app)

    await vi.waitFor(() => expect(names(app)).toEqual(['Zeta Órion']))
  })

  it('tira da listagem o Projeto removido na Busca que as duas mostravam', async () => {
    api.seed({ ...project, name: 'Projeto Iridium' }, { ...project, name: 'Projeto Órion' })
    const app = await mountApp('/')
    expect(app.get('h1').text()).toContain('(2)')

    await search(app, 'orion')
    await toggles(app)[0]!.trigger('click')
    const items = app.findAll('[role="menu"] [role="menuitem"]')
    await items.find((item) => item.text() === 'Remover')!.trigger('click')
    await flushPromises()
    await getByRole(app, 'button', 'Confirmar').trigger('click')
    await vi.waitFor(() => expect(names(app)).toEqual([]))
    await back(app)

    expect(names(app)).toEqual(['Projeto Iridium'])
    expect(app.get('h1').text()).toContain('(1)')
  })

  it('desconta do total uma vez o Projeto removido na Busca', async () => {
    api.seed(...many('Alfa', 25), { ...project, name: 'Zeta Órion' })
    const app = await mountApp('/')
    expect(app.get('h1').text()).toContain('(26)')

    await search(app, 'orion')
    await toggles(app)[0]!.trigger('click')
    const items = app.findAll('[role="menu"] [role="menuitem"]')
    await items.find((item) => item.text() === 'Remover')!.trigger('click')
    await flushPromises()
    await getByRole(app, 'button', 'Confirmar').trigger('click')
    await vi.waitFor(() => expect(names(app)).toEqual([]))
    await back(app)

    expect(app.get('h1').text()).toContain('(25)')
  })
})
