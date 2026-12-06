export type HighlightPart = { text: string; match: boolean }

export function fold(text: string) {
  return text
    .split('')
    .map((char) => char.normalize('NFD').toLowerCase()[0]!)
    .join('')
}

export function highlight(text: string, term: string): HighlightPart[] {
  const needle = fold(term)
  if (!needle) return [{ text, match: false }]

  const haystack = fold(text)
  const parts: HighlightPart[] = []
  let cursor = 0
  let index = haystack.indexOf(needle)

  while (index !== -1) {
    if (index > cursor) parts.push({ text: text.slice(cursor, index), match: false })
    parts.push({ text: text.slice(index, index + needle.length), match: true })
    cursor = index + needle.length
    index = haystack.indexOf(needle, cursor)
  }

  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false })
  return parts
}
