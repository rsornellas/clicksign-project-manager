import { describe, expect, it } from 'vitest'
import { formatDate } from './formatDate'

describe('formatDate', () => {
  it('escreve a data por extenso', () => {
    expect(formatDate('2024-12-12')).toBe('12 de dezembro de 2024')
  })

  it('mantém o dia 01 em qualquer fuso', () => {
    expect(formatDate('2024-09-01')).toBe('01 de setembro de 2024')
  })
})
