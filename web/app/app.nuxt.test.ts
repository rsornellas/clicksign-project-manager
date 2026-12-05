import { beforeEach, describe, expect, it } from 'vitest'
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
