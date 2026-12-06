import { describe, expect, it } from 'vitest'
import { projectSchema } from './project'

const valid = {
  name: 'Projeto Iridium',
  client: 'Clicksign',
  startDate: '2026-01-10',
  endDate: '2026-03-20',
}

function errorsOf(input: Record<string, unknown>) {
  const result = projectSchema.safeParse(input)
  return result.success
    ? {}
    : Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]))
}

describe('projectSchema', () => {
  it('aceita um projeto válido sem capa', () => {
    expect(projectSchema.safeParse(valid).success).toBe(true)
  })

  it('exige ao menos duas palavras no nome', () => {
    expect(errorsOf({ ...valid, name: 'Iridium' }).name).toBe(
      'Por favor, digite ao menos duas palavras',
    )
    expect(errorsOf({ ...valid, name: '   ' }).name).toBeDefined()
  })

  it('conta palavras separadas por qualquer espaço em branco', () => {
    expect(errorsOf({ ...valid, name: '  Projeto \t  Iridium ' }).name).toBeUndefined()
  })

  it('exige ao menos uma palavra no cliente', () => {
    expect(errorsOf({ ...valid, client: '' }).client).toBe('Por favor, digite ao menos uma palavra')
  })

  it('recusa datas vazias, mal formatadas ou inexistentes', () => {
    expect(errorsOf({ ...valid, startDate: '' }).startDate).toBe('Selecione uma data válida')
    expect(errorsOf({ ...valid, startDate: '10/01/2026' }).startDate).toBeDefined()
    expect(errorsOf({ ...valid, endDate: '2026-02-30' }).endDate).toBeDefined()
  })

  it('marca a data final quando ela é anterior à inicial', () => {
    expect(errorsOf({ ...valid, endDate: '2026-01-09' })).toEqual({
      endDate: 'Selecione uma data válida',
    })
  })

  it('valida a ordem das datas mesmo com outro campo inválido', () => {
    expect(errorsOf({ ...valid, name: '', endDate: '2026-01-09' }).endDate).toBe(
      'Selecione uma data válida',
    )
  })

  it('aceita datas iguais e datas no passado', () => {
    expect(
      projectSchema.safeParse({ ...valid, startDate: '2000-01-01', endDate: '2000-01-01' }).success,
    ).toBe(true)
  })

  it('aceita capa jpg ou png de até 5 MB', () => {
    const cover = new File(['x'], 'capa.png', { type: 'image/png' })
    expect(projectSchema.safeParse({ ...valid, cover }).success).toBe(true)
  })

  it('recusa capa de outro tipo ou acima de 5 MB', () => {
    const gif = new File(['x'], 'capa.gif', { type: 'image/gif' })
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'capa.jpg', { type: 'image/jpeg' })
    expect(errorsOf({ ...valid, cover: gif }).cover).toBeDefined()
    expect(errorsOf({ ...valid, cover: big }).cover).toBeDefined()
  })
})
