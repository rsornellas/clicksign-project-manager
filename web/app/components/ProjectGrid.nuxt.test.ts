import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import type { Project } from '~/stores/projects'
import type { VueWrapper } from '@vue/test-utils'
import ProjectGrid from './ProjectGrid.vue'

const projects: Project[] = [
  { id: 1, name: 'Projeto Iridium', client: 'Clicksign', startDate: '2026-01-10', endDate: '2026-03-20', favorite: false },
  { id: 2, name: 'Projeto Órion', client: 'Acme', startDate: '2026-02-01', endDate: '2026-04-30', favorite: false },
]

const toggles = (grid: VueWrapper) => grid.findAll('button[aria-label="Opções do projeto"]')

function mountGrid() {
  return mountSuspended(ProjectGrid, { props: { projects }, attachTo: document.body })
}

describe('Menu de opções do card', () => {
  it('abre e fecha pelos três pontos, com "Editar" levando à edição', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[1]!

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    const edit = grid.get('[role="menu"] [role="menuitem"]')
    expect(edit.text()).toBe('Editar')
    expect(edit.attributes('href')).toBe('/projects/2/edit')

    await toggle.trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(grid.find('[role="menu"]').exists()).toBe(false)
  })

  it('mantém só um menu aberto por vez', async () => {
    const grid = await mountGrid()
    const [first, second] = toggles(grid)

    await first!.trigger('click')
    await second!.trigger('click')

    expect(first!.attributes('aria-expanded')).toBe('false')
    expect(second!.attributes('aria-expanded')).toBe('true')
    expect(grid.findAll('[role="menu"]')).toHaveLength(1)
  })

  it.each(['Enter', ' ', 'ArrowDown'])('abre pelo teclado com %j e foca o primeiro item', async (key) => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!

    await toggle.trigger('keydown', { key })

    expect(toggle.attributes('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent?.trim()).toBe('Editar')
  })

  it('fecha com Esc e devolve o foco aos três pontos', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    await toggle.trigger('keydown', { key: 'ArrowDown' })

    await grid.get('[role="menuitem"]').trigger('keydown', { key: 'Escape' })

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle.element)
  })

  it('fecha quando o foco sai do menu', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    await toggle.trigger('keydown', { key: 'ArrowDown' })

    await grid.get('[role="menuitem"]').trigger('focusout', { relatedTarget: document.body })

    expect(toggle.attributes('aria-expanded')).toBe('false')
  })

  it('continua aberto quando o foco vai dos três pontos para o item', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    await toggle.trigger('click')
    const item = grid.get('[role="menuitem"]')

    await toggle.trigger('focusout', { relatedTarget: item.element })

    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('fecha ao clicar fora, mesmo sem foco dentro do menu', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    await toggle.trigger('click')

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()

    expect(toggle.attributes('aria-expanded')).toBe('false')
  })

  it('não fecha ao clicar dentro do menu', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    await toggle.trigger('click')

    await grid.get('[role="menuitem"]').trigger('pointerdown')

    expect(toggle.attributes('aria-expanded')).toBe('true')
  })

  it('fecha com Esc nos três pontos quando aberto pelo mouse', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    await toggle.trigger('click')

    await toggle.trigger('keydown', { key: 'Escape' })

    expect(toggle.attributes('aria-expanded')).toBe('false')
  })

  it('tem Editar e Remover e navega entre eles pelo teclado', async () => {
    const grid = await mountGrid()
    const toggle = toggles(grid)[0]!
    const focused = () => document.activeElement?.textContent?.trim()

    await toggle.trigger('keydown', { key: 'ArrowUp' })
    expect(grid.findAll('[role="menuitem"]').map(item => item.text())).toEqual(['Editar', 'Remover'])
    expect(focused()).toBe('Remover')

    const menu = grid.get('[role="menu"]')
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
