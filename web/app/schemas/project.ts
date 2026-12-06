import { z } from 'zod'

export const MAX_COVER_SIZE = 5 * 1024 * 1024
export const COVER_TYPES = ['image/jpeg', 'image/png']

const DATE_MESSAGE = 'Selecione uma data válida'

const countWords = (value: string) => value.trim().split(/\s+/).filter(Boolean).length

function isRealDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(Date.UTC(year, month - 1, day))

  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

export const isValidCover = (file: File) =>
  COVER_TYPES.includes(file.type) && file.size <= MAX_COVER_SIZE

const date = z.string().refine(isRealDate, DATE_MESSAGE)

const fields = z.object({
  name: z.string().refine((v) => countWords(v) >= 2, 'Por favor, digite ao menos duas palavras'),
  client: z.string().refine((v) => countWords(v) >= 1, 'Por favor, digite ao menos uma palavra'),
  startDate: date,
  endDate: date,
  cover: z
    .instanceof(File)
    .refine(isValidCover, 'Escolha uma imagem .jpg ou .png de até 5 MB')
    .optional(),
})

export const projectSchema = fields.refine((data) => data.endDate >= data.startDate, {
  message: DATE_MESSAGE,
  path: ['endDate'],
  when: (payload) =>
    fields.pick({ startDate: true, endDate: true }).safeParse(payload.value).success,
})

export type ProjectInput = z.infer<typeof projectSchema>

export type ProjectChanges = Omit<ProjectInput, 'cover'> & { cover?: File | null }
