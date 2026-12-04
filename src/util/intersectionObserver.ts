/**
 * IntersectionObserver support.
 *
 * Some embedded webviews and older browsers don't have IntersectionObserver.
 * The site must still work there: content counts as in view, and infinite
 * lists load from a scroll check instead. Nothing may throw.
 *
 * Our own code calls `supportsIntersectionObserver()` and takes its fallback
 * path when it returns false. Library code (MUI's scrollable Tabs) calls
 * `new IntersectionObserver` directly, so the client entry installs an inert
 * stand-in with `installIntersectionObserverFallback()`.
 */

let installedFallback: typeof IntersectionObserver | undefined

/** True only for the browser's own IntersectionObserver (not our stand-in). */
export function supportsIntersectionObserver(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.IntersectionObserver === "function" &&
    window.IntersectionObserver !== installedFallback
  )
}

/**
 * An observer that reports every observed element once as fully in view.
 * Library code then behaves as if everything is visible (MUI Tabs hides its
 * scroll arrows; the tabs still scroll by swipe or wheel).
 */
class InViewIntersectionObserver implements IntersectionObserver {
  readonly root: Element | Document | null
  readonly rootMargin: string
  readonly scrollMargin = "0px"
  readonly thresholds: ReadonlyArray<number>
  private readonly callback: IntersectionObserverCallback
  private readonly targets = new Set<Element>()

  constructor(
    callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {},
  ) {
    this.callback = callback
    this.root = options.root ?? null
    this.rootMargin = options.rootMargin ?? "0px"
    const threshold = options.threshold ?? 0
    this.thresholds = Array.isArray(threshold) ? threshold : [threshold]
  }

  observe(target: Element): void {
    if (this.targets.has(target)) return
    this.targets.add(target)
    // Async, like the real observer: callers expect the callback after observe()
    setTimeout(() => {
      if (!this.targets.has(target)) return
      const rect = target.getBoundingClientRect()
      const entry: IntersectionObserverEntry = {
        boundingClientRect: rect,
        intersectionRatio: 1,
        intersectionRect: rect,
        isIntersecting: true,
        rootBounds: null,
        target,
        time: Date.now(),
      }
      this.callback([entry], this)
    }, 0)
  }

  unobserve(target: Element): void {
    this.targets.delete(target)
  }

  disconnect(): void {
    this.targets.clear()
  }

  takeRecords(): IntersectionObserverEntry[] {
    return []
  }
}

/** Installs the in-view stand-in when the browser has no IntersectionObserver. */
export function installIntersectionObserverFallback(): void {
  if (typeof window === "undefined") return
  if (typeof window.IntersectionObserver === "function") return
  installedFallback = InViewIntersectionObserver
  window.IntersectionObserver = InViewIntersectionObserver
}
