import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { freshPinia } from '../../test/project-page'
import { mountApp } from '../../test/app'
import { getByRole, queryByRole } from '../../test/queries'
import { fakeApi } from '../../test/fake-api'

beforeEach(() => {
  freshPinia()
  fakeApi()
  localStorage.clear()
})

async function openSearch(app: VueWrapper) {
  await vi.waitFor(() => getByRole(app, 'button', 'Buscar'))
  await getByRole(app, 'button', 'Buscar').trigger('click')
}

const input = (app: VueWrapper) => app.get('input[placeholder="Digite o nome do projeto..."]')

async function searchFor(app: VueWrapper, term: string) {
  await input(app).setValue(term)
  await input(app).trigger('keydown', { key: 'Enter' })
}

const history = (app: VueWrapper) => app.findAll('header li').map((item) => item.text())

describe('Barra de busca', () => {
  it('não busca com menos de 3 caracteres', async () => {
    const app = await mountApp('/')
    await openSearch(app)

    for (const term of ['or', ' or ', '😀a']) {
      await input(app).setValue(term)
      expect(app.text()).not.toContain('Pressione ENTER')
      await input(app).trigger('keydown', { key: 'Enter' })
      await flushPromises()
      expect(useRoute().path).toBe('/')
    }
    expect(history(app)).toEqual([])
  })

  it('busca com 3 caracteres e guarda o termo no histórico', async () => {
    const app = await mountApp('/')
    await openSearch(app)

    await searchFor(app, '  ori ')

    await vi.waitFor(() => expect(useRoute().fullPath).toBe('/busca?q=ori'))
    await useRouter().push('/')
    await openSearch(app)
    expect(history(app)).toEqual(['ori'])
  })

  it('mantém o histórico depois de recarregar a página', async () => {
    const app = await mountApp('/')
    await openSearch(app)
    await searchFor(app, 'orion')
    await vi.waitFor(() => expect(useRoute().query.q).toBe('orion'))
    app.unmount()

    freshPinia()
    const reloaded = await mountApp('/')
    await openSearch(reloaded)

    expect(history(reloaded)).toEqual(['orion'])
  })

  it('mostra as 5 buscas mais recentes, sem repetir o mesmo termo', async () => {
    const app = await mountApp('/')

    for (const term of ['alfa', 'beta', 'gama', 'delta', 'ALFA', 'zeta', 'omega']) {
      await openSearch(app)
      await searchFor(app, term)
      await vi.waitFor(() => expect(useRoute().query.q).toBe(term))
      await useRouter().push('/')
    }
    await openSearch(app)

    expect(history(app)).toEqual(['omega', 'zeta', 'ALFA', 'delta', 'gama'])
  })

  it('repete uma busca do histórico e remove um termo dele', async () => {
    localStorage.setItem('search-history', JSON.stringify(['orion', 'zeta']))
    const app = await mountApp('/')
    await openSearch(app)

    await app.findAll('header li')[1]!.findAll('button')[1]!.trigger('click')
    expect(history(app)).toEqual(['orion'])

    await getByRole(app, 'button', 'orion').trigger('click')
    await vi.waitFor(() => expect(useRoute().fullPath).toBe('/busca?q=orion'))
    expect(queryByRole(app, 'button', 'Buscar')).toBeUndefined()
  })
})

describe('Resultado da busca pela URL', () => {
  it('volta para a listagem com termo curto, contando emoji como um caractere', async () => {
    await mountApp('/busca?q=%F0%9F%98%80a')

    await vi.waitFor(() => expect(useRoute().path).toBe('/'))
  })
})
