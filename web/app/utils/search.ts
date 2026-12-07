const MIN_TERM_LENGTH = 3

export function isSearchable(term: string) {
  return [...term.trim()].length >= MIN_TERM_LENGTH
}
