import type { Ref } from 'vue'

export function useInfiniteScroll(
  target: Readonly<Ref<HTMLElement | null>>,
  onReach: () => void,
  observeAgainWhen: () => unknown,
) {
  let observer: IntersectionObserver | undefined

  onMounted(() => {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) onReach()
      },
      { rootMargin: '600px' },
    )
    if (target.value) observer.observe(target.value)
  })

  watch(
    [target, observeAgainWhen],
    ([element], [previous]) => {
      if (!observer) return
      if (previous) observer.unobserve(previous)
      if (element) observer.observe(element)
    },
    { flush: 'post' },
  )

  onBeforeUnmount(() => observer?.disconnect())
}
