const KEY = 'search-history'

export function useSearchHistory() {
  const items = ref<string[]>(JSON.parse(localStorage.getItem(KEY) ?? '[]'))

  watch(items, (value) => localStorage.setItem(KEY, JSON.stringify(value)))

  function add(term: string) {
    const rest = items.value.filter((item) => item.toLowerCase() !== term.toLowerCase())
    items.value = [term, ...rest].slice(0, 5)
  }

  function remove(term: string) {
    items.value = items.value.filter((item) => item !== term)
  }

  return { items, add, remove }
}
