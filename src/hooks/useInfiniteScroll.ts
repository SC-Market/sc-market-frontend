import { useRef, useEffect } from "react"
import { supportsIntersectionObserver } from "../util/intersectionObserver"

/**
 * Hook for infinite scroll pagination.
 * Returns a ref to attach to a sentinel element at the bottom of the list.
 * Without IntersectionObserver it checks the sentinel's position on mount,
 * on scroll (of the page or any inner scroller) and on resize.
 */
export function useInfiniteScroll(options: {
  hasMore: boolean
  isLoading: boolean
  onLoadMore: () => void
  threshold?: number
}) {
  const { hasMore, isLoading, onLoadMore, threshold = 200 } = options
  const sentinelRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return

    if (!supportsIntersectionObserver()) {
      const check = () => {
        if (!hasMore || isLoading) return
        const { top } = sentinel.getBoundingClientRect()
        if (top - threshold <= window.innerHeight) onLoadMore()
      }
      check()
      document.addEventListener("scroll", check, {
        capture: true,
        passive: true,
      })
      window.addEventListener("resize", check, { passive: true })
      return () => {
        document.removeEventListener("scroll", check, { capture: true })
        window.removeEventListener("resize", check)
      }
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !isLoading) {
          onLoadMore()
        }
      },
      { rootMargin: `${threshold}px` },
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, isLoading, onLoadMore, threshold])

  return sentinelRef
}
