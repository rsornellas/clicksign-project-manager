import { describe, expect, it } from 'vitest'
import { fold, highlight } from './highlight'

describe('fold', () => {
  it.each([
    ['Projeto Iridium', 'projeto iridium'],
    ['Projeto Órion', 'projeto orion'],
    ['AÇÃO Ágil', 'acao agil'],
    ['Über Straße', 'uber straße'],
    ['Ñandú São João', 'nandu sao joao'],
    ['Projeto 2026 – X', 'projeto 2026 – x'],
    ['Øresund Æble', 'øresund æble'],
    ['🚀 Órion', '🚀 orion'],
    ['İstanbul ẞ', 'istanbul ß'],
  ])('normaliza %s como o NameKey da API', (name, key) => {
    expect(fold(name)).toBe(key)
  })

  it('ignora caixa e acento sem mudar o tamanho do texto', () => {
    expect(fold('Projéto Ação')).toBe('projeto acao')
    expect(fold('Projéto Ação')).toHaveLength('Projéto Ação'.length)
  })

  it('mantém o tamanho com emoji', () => {
    expect(fold('🚀 App')).toHaveLength('🚀 App'.length)
  })
})

describe('highlight', () => {
  it('devolve o texto inteiro sem destaque quando não há correspondência', () => {
    expect(highlight('Projeto 01', 'xyz')).toEqual([{ text: 'Projeto 01', match: false }])
  })

  it('devolve o texto inteiro sem destaque quando o termo é vazio', () => {
    expect(highlight('Projeto 01', '')).toEqual([{ text: 'Projeto 01', match: false }])
  })

  it('destaca o trecho do início mantendo a caixa original', () => {
    expect(highlight('Projeto 01', 'projet')).toEqual([
      { text: 'Projet', match: true },
      { text: 'o 01', match: false },
    ])
  })

  it('destaca trechos no meio e no fim', () => {
    expect(highlight('Novo projeto', 'proj')).toEqual([
      { text: 'Novo ', match: false },
      { text: 'proj', match: true },
      { text: 'eto', match: false },
    ])
    expect(highlight('Meu projeto', 'jeto')).toEqual([
      { text: 'Meu pro', match: false },
      { text: 'jeto', match: true },
    ])
  })

  it('destaca todas as ocorrências', () => {
    expect(highlight('Ana e Ana', 'ana')).toEqual([
      { text: 'Ana', match: true },
      { text: ' e ', match: false },
      { text: 'Ana', match: true },
    ])
  })

  it('ignora acento no texto e no termo', () => {
    expect(highlight('Gestão', 'gesta')).toEqual([
      { text: 'Gestã', match: true },
      { text: 'o', match: false },
    ])
    expect(highlight('Gestao', 'GESTÃ')).toEqual([
      { text: 'Gesta', match: true },
      { text: 'o', match: false },
    ])
  })
})
