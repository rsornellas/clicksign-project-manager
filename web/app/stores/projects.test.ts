import { beforeEach, describe, expect, it } from 'vitest'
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
