import { vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { VueWrapper } from '@vue/test-utils'

export function freshPinia() {
  const pinia = createPinia()
  setActivePinia(pinia)
  return pinia
}

export function stubObjectUrls() {
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:capa')
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
}

export async function chooseCover(page: VueWrapper, file: File) {
  const input = page.get('input[type="file"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
}
