import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useProjectsStore } from './projects'

const input = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

describe('useProjectsStore.create', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('guarda o projeto como não favorito', () => {
    const store = useProjectsStore()

    const project = store.create(input)

    expect(project).toMatchObject({ ...input, favorite: false })
    expect(store.items).toEqual([project])
  })

  it('gera ids diferentes em criações seguidas', () => {
    const store = useProjectsStore()

    const first = store.create(input)
    const second = store.create(input)

    expect(second.id).not.toBe(first.id)
  })

  it('cria uma URL para a capa', () => {
    const store = useProjectsStore()
    const cover = new File(['x'], 'capa.png', { type: 'image/png' })

    const project = store.create({ ...input, cover })

    expect(project.coverUrl).toMatch(/^blob:/)
  })

  it('não cria URL sem capa', () => {
    const store = useProjectsStore()

    expect(store.create(input).coverUrl).toBeUndefined()
  })

  it('não altera o objeto recebido', () => {
    const store = useProjectsStore()
    const original = { ...input }

    store.create(original)

    expect(original).toEqual(input)
  })
})

describe('useProjectsStore.toggleFavorite', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('favorita e desfavorita o projeto', () => {
    const store = useProjectsStore()
    const { id } = store.create(input)

    store.toggleFavorite(id)
    expect(store.items[0]?.favorite).toBe(true)

    store.toggleFavorite(id)
    expect(store.items[0]?.favorite).toBe(false)
  })
})

describe('useProjectsStore.visible', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 15, 12))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  function seed() {
    const store = useProjectsStore()
    store.create({ ...input, name: 'Órion Beta', startDate: '2026-02-01', endDate: '2026-09-01' })
    store.create({ ...input, name: 'Alfa Zeta', startDate: '2026-04-01', endDate: '2026-01-01' })
    store.create({ ...input, name: 'Delta Sul', startDate: '2026-03-01', endDate: '2026-07-01' })
    store.create({ ...input, name: 'beta Norte', startDate: '2025-12-01', endDate: '2026-06-15' })
    return store
  }

  const names = (store: ReturnType<typeof useProjectsStore>) => store.visible.map((p) => p.name)

  it('ordena por nome por padrão, ignorando acento e caixa', () => {
    const store = seed()

    expect(names(store)).toEqual(['Alfa Zeta', 'beta Norte', 'Delta Sul', 'Órion Beta'])
  })

  it('ordena pelos iniciados mais recentes', () => {
    const store = seed()
    store.sort = 'recent'

    expect(names(store)).toEqual(['Alfa Zeta', 'Delta Sul', 'Órion Beta', 'beta Norte'])
  })

  it('ordena pelo prazo mais próximo, com os encerrados no fim', () => {
    const store = seed()
    store.sort = 'ending'

    expect(names(store)).toEqual(['beta Norte', 'Delta Sul', 'Órion Beta', 'Alfa Zeta'])
  })

  it('mostra só os favoritos com o filtro ligado', () => {
    const store = seed()
    store.toggleFavorite(store.items[2]!.id)
    store.favoritesOnly = true

    expect(names(store)).toEqual(['Delta Sul'])
  })

  it('não reordena a lista original', () => {
    const store = seed()
    const before = store.items.map((p) => p.name)

    void store.visible

    expect(store.items.map((p) => p.name)).toEqual(before)
  })
})

describe('useProjectsStore.search', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  function seed() {
    const store = useProjectsStore()
    store.create({ ...input, name: 'Projeto Órion', client: 'Acme' })
    store.create({ ...input, name: 'Gestão de contratos', client: 'Projetos SA' })
    store.create({ ...input, name: 'app projeto', client: 'Acme' })
    return store
  }

  it('encontra pelo nome ignorando caixa e acento, em ordem alfabética', () => {
    const store = seed()

    expect(store.search('PROJÉTO').map((p) => p.name)).toEqual(['app projeto', 'Projeto Órion'])
  })

  it('não procura no cliente', () => {
    const store = seed()

    expect(store.search('acme')).toEqual([])
  })

  it('ignora espaços nas pontas do termo', () => {
    const store = seed()

    expect(store.search('  gestao ').map((p) => p.name)).toEqual(['Gestão de contratos'])
  })
})

describe('useProjectsStore.find', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('encontra o projeto pelo id', () => {
    const store = useProjectsStore()
    store.create(input)
    const second = store.create({ ...input, name: 'Projeto Órion' })

    expect(store.find(second.id)).toEqual(second)
  })

  it('não encontra id inexistente', () => {
    const store = useProjectsStore()
    store.create(input)

    expect(store.find(99)).toBeUndefined()
  })
})

describe('useProjectsStore.update', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  const changes = {
    name: 'Projeto Órion',
    client: 'Acme',
    startDate: '2026-02-01',
    endDate: '2026-04-30',
  }

  it('troca nome, cliente e datas mantendo id, favorito e capa', () => {
    const store = useProjectsStore()
    const cover = new File(['x'], 'capa.png', { type: 'image/png' })
    const { id, coverUrl } = store.create({ ...input, cover })
    store.toggleFavorite(id)

    store.update(id, changes)

    expect(store.find(id)).toMatchObject({ ...changes, id, favorite: true, coverUrl, cover })
  })

  it('ignora id inexistente', () => {
    const store = useProjectsStore()
    const before = { ...store.create(input) }

    store.update(99, changes)

    expect(store.items).toEqual([before])
  })

  it('reordena a listagem com os dados novos', () => {
    const store = useProjectsStore()
    const alfa = store.create({ ...input, name: 'Alfa Zeta' })
    store.create({ ...input, name: 'Beta Norte' })

    store.update(alfa.id, { ...input, name: 'Gama Sul' })

    expect(store.visible.map((p) => p.name)).toEqual(['Beta Norte', 'Gama Sul'])
  })

  it('libera a URL da capa antiga ao remover ou trocar', () => {
    const store = useProjectsStore()
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const { id, coverUrl: first } = store.create({
      ...input,
      cover: new File(['x'], 'capa.png', { type: 'image/png' }),
    })

    store.update(id, { ...input, cover: new File(['y'], 'nova.png', { type: 'image/png' }) })
    const second = store.find(id)?.coverUrl
    store.update(id, { ...input, cover: null })

    expect(revoke.mock.calls).toEqual([[first], [second]])
  })
})

describe('useProjectsStore.remove', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('tira o projeto da lista', () => {
    const store = useProjectsStore()
    const alfa = store.create({ ...input, name: 'Alfa Zeta' })
    store.create({ ...input, name: 'Beta Norte' })

    store.remove(alfa.id)

    expect(store.items.map((p) => p.name)).toEqual(['Beta Norte'])
  })

  it('libera a URL da capa', () => {
    const store = useProjectsStore()
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const { id, coverUrl } = store.create({
      ...input,
      cover: new File(['x'], 'capa.png', { type: 'image/png' }),
    })

    store.remove(id)

    expect(revoke.mock.calls).toEqual([[coverUrl]])
  })

  it('não libera URL de projeto sem capa', () => {
    const store = useProjectsStore()
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const { id } = store.create(input)

    store.remove(id)

    expect(revoke).not.toHaveBeenCalled()
  })

  it('ignora id inexistente', () => {
    const store = useProjectsStore()
    const before = { ...store.create(input) }

    store.remove(99)

    expect(store.items).toEqual([before])
  })
})
