const formatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

export function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number) as [number, number, number]
  return formatter.format(new Date(Date.UTC(year, month - 1, day)))
}
