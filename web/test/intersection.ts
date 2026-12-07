import { vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void

export function stubIntersectionObserver() {
  const observers = new Set<FakeObserver>()
  let visible = false

  class FakeObserver {
    readonly targets = new Set<Element>()

    constructor(readonly callback: Callback) {
      observers.add(this)
    }

    observe(target: Element) {
      this.targets.add(target)
      if (visible) this.callback([{ target, isIntersecting: true }])
    }

    unobserve(target: Element) {
      this.targets.delete(target)
    }

    disconnect() {
      this.targets.clear()
      observers.delete(this)
    }

    takeRecords() {
      return []
    }
  }

  vi.stubGlobal('IntersectionObserver', FakeObserver)

  return {
    stayVisible() {
      visible = true
    },
    async reveal() {
      for (const observer of observers) {
        const entries = [...observer.targets].map((target) => ({ target, isIntersecting: true }))
        if (entries.length) observer.callback(entries)
      }
      await flushPromises()
    },
  }
}
