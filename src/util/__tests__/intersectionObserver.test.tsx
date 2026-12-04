import React, { useRef } from "react"
import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  installIntersectionObserverFallback,
  supportsIntersectionObserver,
} from "../intersectionObserver"
import { useOnScreen } from "../../hooks/useOnScreen"
import { useInfiniteScroll } from "../../hooks/useInfiniteScroll"

const native = window.IntersectionObserver

function OnScreen() {
  const ref = useRef<HTMLDivElement>(null)
  const visible = useOnScreen(ref)
  return <div ref={ref}>{visible ? "visible" : "hidden"}</div>
}

function List({ onLoadMore }: { onLoadMore: () => void }) {
  const sentinelRef = useInfiniteScroll({
    hasMore: true,
    isLoading: false,
    onLoadMore,
  })
  return <div ref={sentinelRef} />
}

describe("without IntersectionObserver", () => {
  beforeEach(() => {
    Reflect.deleteProperty(window, "IntersectionObserver")
  })
  afterEach(() => {
    window.IntersectionObserver = native
  })

  it("reports no support, even after the stand-in is installed", () => {
    expect(supportsIntersectionObserver()).toBe(false)
    installIntersectionObserverFallback()
    expect(typeof window.IntersectionObserver).toBe("function")
    expect(supportsIntersectionObserver()).toBe(false)
  })

  it("the stand-in reports observed elements as in view, without throwing", async () => {
    installIntersectionObserverFallback()
    const callback = vi.fn()
    const observer = new window.IntersectionObserver(callback)
    const target = document.createElement("div")
    observer.observe(target)
    await waitFor(() => expect(callback).toHaveBeenCalledTimes(1))
    expect(callback.mock.calls[0][0][0]).toMatchObject({
      target,
      isIntersecting: true,
      intersectionRatio: 1,
    })
    observer.disconnect()
  })

  it("useOnScreen treats the element as in view", async () => {
    render(<OnScreen />)
    expect(await screen.findByText("visible")).toBeInTheDocument()
  })

  it("useInfiniteScroll loads more when the sentinel is near the viewport", async () => {
    const onLoadMore = vi.fn()
    render(<List onLoadMore={onLoadMore} />)
    // happy-dom lays nothing out: the sentinel sits at the top of the viewport
    await waitFor(() => expect(onLoadMore).toHaveBeenCalled())
    onLoadMore.mockClear()
    document.dispatchEvent(new Event("scroll"))
    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })
})

describe("with IntersectionObserver", () => {
  it("leaves the browser's observer alone", () => {
    installIntersectionObserverFallback()
    expect(window.IntersectionObserver).toBe(native)
    expect(supportsIntersectionObserver()).toBe(true)
  })
})
