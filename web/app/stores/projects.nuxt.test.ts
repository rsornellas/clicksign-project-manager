import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ProjectNotFoundError, useProjectsStore } from './projects'
import { fakeApi } from '../../test/fake-api'

const input = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

const capa = (name = 'capa.png') => new File(['x'], name, { type: 'image/png' })

let objectUrls = 0

beforeEach(() => {
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++objectUrls}`)
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function loaded(...projects: Parameters<ReturnType<typeof fakeApi>['seed']>) {
  fakeApi().seed(...projects)
  const store = useProjectsStore()
  await store.load()
  return store
}

describe('useProjectsStore.toggleFavorite', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('favorita e desfavorita o projeto', async () => {
    const store = await loaded(input)
    const id = store.items[0]!.id

    await store.toggleFavorite(id)
    expect(store.items[0]?.favorite).toBe(true)

    await store.toggleFavorite(id)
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
    return loaded(
      { ...input, name: 'Órion Beta', startDate: '2026-02-01', endDate: '2026-09-01' },
      { ...input, name: 'Alfa Zeta', startDate: '2026-04-01', endDate: '2026-01-01' },
      { ...input, name: 'Delta Sul', startDate: '2026-03-01', endDate: '2026-07-01' },
      { ...input, name: 'beta Norte', startDate: '2025-12-01', endDate: '2026-06-15' },
    )
  }

  const names = (store: ReturnType<typeof useProjectsStore>) => store.visible.map((p) => p.name)

  it('ordena por nome por padrão, ignorando acento e caixa', async () => {
    const store = await seed()

    expect(names(store)).toEqual(['Alfa Zeta', 'beta Norte', 'Delta Sul', 'Órion Beta'])
  })

  it('ordena pelos iniciados mais recentes', async () => {
    const store = await seed()
    store.sort = 'recent'

    expect(names(store)).toEqual(['Alfa Zeta', 'Delta Sul', 'Órion Beta', 'beta Norte'])
  })

  it('ordena pelo prazo mais próximo, com os encerrados no fim', async () => {
    const store = await seed()
    store.sort = 'ending'

    expect(names(store)).toEqual(['beta Norte', 'Delta Sul', 'Órion Beta', 'Alfa Zeta'])
  })

  it('mostra só os favoritos com o filtro ligado', async () => {
    const store = await seed()
    await store.toggleFavorite(store.items.find((p) => p.name === 'Delta Sul')!.id)
    store.favoritesOnly = true

    expect(names(store)).toEqual(['Delta Sul'])
  })

  it('não reordena a lista original', async () => {
    const store = await seed()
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
    return loaded(
      { ...input, name: 'Projeto Órion', client: 'Acme' },
      { ...input, name: 'Gestão de contratos', client: 'Projetos SA' },
      { ...input, name: 'app projeto', client: 'Acme' },
    )
  }

  it('encontra pelo nome ignorando caixa e acento, em ordem alfabética', async () => {
    const store = await seed()

    expect(store.search('PROJÉTO').map((p) => p.name)).toEqual(['app projeto', 'Projeto Órion'])
  })

  it('não procura no cliente', async () => {
    const store = await seed()

    expect(store.search('acme')).toEqual([])
  })

  it('ignora espaços nas pontas do termo', async () => {
    const store = await seed()

    expect(store.search('  gestao ').map((p) => p.name)).toEqual(['Gestão de contratos'])
  })
})

describe('useProjectsStore.find', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('encontra o projeto pelo id', async () => {
    const store = await loaded(input, { ...input, name: 'Projeto Órion' })
    const second = store.items.find((p) => p.name === 'Projeto Órion')!

    expect(store.find(second.id)).toEqual(second)
  })

  it('não encontra id inexistente', async () => {
    const store = await loaded(input)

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

  it('troca nome, cliente e datas mantendo id, favorito e capa', async () => {
    const store = await loaded({ ...input, favorite: true })
    const id = store.items[0]!.id
    const cover = capa()
    await store.update(id, { ...input, cover })
    const coverUrl = store.find(id)?.coverUrl

    await store.update(id, changes)

    expect(store.find(id)).toMatchObject({ ...changes, id, favorite: true, coverUrl, cover })
  })

  it('recusa id inexistente sem mexer na lista', async () => {
    const store = await loaded(input)
    const before = { ...store.items[0]! }

    await expect(store.update(99, changes)).rejects.toBeInstanceOf(ProjectNotFoundError)

    expect(store.items).toEqual([before])
  })

  it('reordena a listagem com os dados novos', async () => {
    const store = await loaded({ ...input, name: 'Alfa Zeta' }, { ...input, name: 'Beta Norte' })
    const alfa = store.items[0]!

    await store.update(alfa.id, { ...input, name: 'Gama Sul' })

    expect(store.visible.map((p) => p.name)).toEqual(['Beta Norte', 'Gama Sul'])
  })

  it('libera a URL da capa antiga ao remover ou trocar', async () => {
    const store = await loaded(input)
    const id = store.items[0]!.id
    await store.update(id, { ...input, cover: capa() })
    const first = store.find(id)?.coverUrl
    const revoke = vi.spyOn(URL, 'revokeObjectURL')

    await store.update(id, { ...input, cover: capa('nova.png') })
    const second = store.find(id)?.coverUrl
    await store.update(id, { ...input, cover: null })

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

  it('tira o projeto da lista', async () => {
    const store = await loaded({ ...input, name: 'Alfa Zeta' }, { ...input, name: 'Beta Norte' })
    const alfa = store.items[0]!

    await store.remove(alfa.id)

    expect(store.items.map((p) => p.name)).toEqual(['Beta Norte'])
  })

  it('libera a URL da capa', async () => {
    const store = await loaded(input)
    const id = store.items[0]!.id
    await store.update(id, { ...input, cover: capa() })
    const coverUrl = store.find(id)?.coverUrl
    const revoke = vi.spyOn(URL, 'revokeObjectURL')

    await store.remove(id)

    expect(revoke.mock.calls).toEqual([[coverUrl]])
  })

  it('não libera URL de projeto sem capa', async () => {
    const store = await loaded(input)
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const id = store.items[0]!.id

    await store.remove(id)

    expect(revoke).not.toHaveBeenCalled()
  })

  it('rejeita e mantém o projeto quando a API falha', async () => {
    const api = fakeApi()
    api.seed(input)
    const store = useProjectsStore()
    await store.load()
    api.failWith('remove', 500)
    const id = store.items[0]!.id

    await expect(store.remove(id)).rejects.toThrow()

    expect(store.items.map((p) => p.id)).toEqual([id])
    expect(store.total).toBe(1)
  })

  it('ignora id inexistente', async () => {
    const store = await loaded(input)
    const before = { ...store.items[0]! }

    await store.remove(99)

    expect(store.items).toEqual([before])
  })
})
