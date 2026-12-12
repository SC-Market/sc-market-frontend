import { describe, expect, it } from "vitest"
import {
  isExtensionMessagingError,
  isInjectedDescriptorRecursion,
  isMachineTranslated,
  isStaleChunkEvent,
  isNoiseEvent,
  isResizeObserverLoopNoise,
  type ReportedError,
} from "../bugsnagLoader"

describe("isResizeObserverLoopNoise", () => {
  it("matches the browsers' ResizeObserver loop notices", () => {
    expect(
      isResizeObserverLoopNoise(
        "ResizeObserver loop completed with undelivered notifications.",
      ),
    ).toBe(true)
    expect(
      isResizeObserverLoopNoise(
        "ResizeObserver loop completed with undelivered notifications",
      ),
    ).toBe(true)
    expect(
      isResizeObserverLoopNoise("ResizeObserver loop limit exceeded"),
    ).toBe(true)
    expect(
      isResizeObserverLoopNoise(
        "Uncaught Error: ResizeObserver loop completed with undelivered notifications.",
      ),
    ).toBe(true)
  })

  it("leaves every other error, ResizeObserver ones included, reported", () => {
    expect(isResizeObserverLoopNoise("Load failed")).toBe(false)
    expect(
      isResizeObserverLoopNoise(
        "Failed to construct 'ResizeObserver': 1 argument required",
      ),
    ).toBe(false)
    expect(
      isResizeObserverLoopNoise(
        "Cannot read properties of null (reading 'offsetHeight') in ResizeObserver loop completed with undelivered notifications",
      ),
    ).toBe(false)
  })
})

// The /market event (Windows, Chrome 157): an extension's inline script
// wraps Object.getOwnPropertyDescriptor and recurses into its own wrapper.
const extensionFrame = {
  file: "https://sc-market.space/market",
  method: "Object.getOwnPropertyDescriptor [as _getOwnPropertyDescriptor]",
  lineNumber: 1,
  columnNumber: 2995,
}
const extensionRecursion: ReportedError = {
  errorClass: "RangeError",
  errorMessage: "Maximum call stack size exceeded",
  stacktrace: Array.from({ length: 40 }, () => ({ ...extensionFrame })),
}

// A stack overflow in our own code: the frames are in the bundle.
const appRecursion: ReportedError = {
  errorClass: "RangeError",
  errorMessage: "Maximum call stack size exceeded",
  stacktrace: [
    {
      file: "https://sc-market.space/assets/MarketPage-B2x9kQ1a.js",
      method: "walkTree",
    },
    {
      file: "https://sc-market.space/assets/MarketPage-B2x9kQ1a.js",
      method: "walkTree",
    },
  ],
}

describe("isInjectedDescriptorRecursion", () => {
  it("matches the extension's self-wrapping getOwnPropertyDescriptor", () => {
    expect(isInjectedDescriptorRecursion(extensionRecursion)).toBe(true)
    expect(isNoiseEvent([extensionRecursion])).toBe(true)
  })

  it("keeps a stack overflow in our own code", () => {
    expect(isInjectedDescriptorRecursion(appRecursion)).toBe(false)
    expect(isNoiseEvent([appRecursion])).toBe(false)
  })

  it("keeps the overflow when any frame is ours", () => {
    const mixed: ReportedError = {
      ...extensionRecursion,
      stacktrace: [
        ...extensionRecursion.stacktrace,
        {
          file: "https://sc-market.space/assets/index-Dk3l1x.js",
          method: "Object.getOwnPropertyDescriptor",
        },
      ],
    }
    expect(isInjectedDescriptorRecursion(mixed)).toBe(false)
  })

  it("keeps an inline-script frame that is not the descriptor wrapper", () => {
    const other: ReportedError = {
      ...extensionRecursion,
      stacktrace: [
        ...extensionRecursion.stacktrace,
        { file: "https://sc-market.space/market", method: "render" },
      ],
    }
    expect(isInjectedDescriptorRecursion(other)).toBe(false)
  })

  it("keeps other errors with the same frames, and empty stacks", () => {
    expect(
      isInjectedDescriptorRecursion({
        ...extensionRecursion,
        errorClass: "TypeError",
        errorMessage: "x is undefined",
      }),
    ).toBe(false)
    expect(
      isInjectedDescriptorRecursion({ ...extensionRecursion, stacktrace: [] }),
    ).toBe(false)
  })

  it("drops an event only when all of its errors are noise", () => {
    expect(isNoiseEvent([])).toBe(false)
    expect(isNoiseEvent([extensionRecursion, appRecursion])).toBe(false)
  })
})

describe("isExtensionMessagingError", () => {
  // Seen on Mobile Safari, unhandled, with no stack (BugSnag, Dec 2026).
  const tabNotFound: ReportedError = {
    errorClass: "Error",
    errorMessage: "Invalid call to runtime.sendMessage(). Tab not found.",
    stacktrace: [],
  }

  it("drops an extension's runtime.sendMessage failure", () => {
    expect(isExtensionMessagingError(tabNotFound)).toBe(true)
    expect(isNoiseEvent([tabNotFound])).toBe(true)
  })

  it("keeps it when a frame is in our bundle, and other messages", () => {
    expect(
      isExtensionMessagingError({
        ...tabNotFound,
        stacktrace: [
          {
            file: "https://sc-market.space/assets/entry.client-abc.js",
            method: "send",
          },
        ],
      }),
    ).toBe(false)
    expect(
      isExtensionMessagingError({
        ...tabNotFound,
        errorMessage: "Tab not found",
      }),
    ).toBe(false)
  })
})

describe("isMachineTranslated", () => {
  function doc(html: string, htmlClass = ""): Document {
    const d = document.implementation.createHTMLDocument("t")
    d.documentElement.className = htmlClass
    d.body.innerHTML = html
    return d
  }

  it("spots Chrome's and Edge's page translation", () => {
    expect(isMachineTranslated(doc("<p>x</p>", "translated-ltr"))).toBe(true)
    expect(isMachineTranslated(doc("<p>x</p>", "translated-rtl"))).toBe(true)
    expect(isMachineTranslated(doc('<p _msttexthash="123">x</p>'))).toBe(true)
  })

  it("is false for an untouched page", () => {
    expect(isMachineTranslated(doc("<p>x</p>", "light"))).toBe(false)
  })
})

describe("isStaleChunkEvent", () => {
  const chunk = (errorMessage: string): ReportedError => ({
    errorClass: "TypeError",
    errorMessage,
    stacktrace: [],
  })

  // Seen in BugSnag (Dec 2026): each chunk name used to open a new error.
  it.each([
    "Failed to fetch dynamically imported module: https://sc-market.space/assets/index-uGio3P0L.js",
    "error loading dynamically imported module: https://sc-market.space/assets/FrontendError-C4NXsiEb.js",
    "Importing a module script failed.",
  ])("groups %s", (message) => {
    expect(isStaleChunkEvent([chunk(message)])).toBe(true)
  })

  it("leaves other errors alone", () => {
    expect(isStaleChunkEvent([])).toBe(false)
    expect(isStaleChunkEvent([chunk("x is undefined")])).toBe(false)
    expect(
      isStaleChunkEvent([
        chunk("Importing a module script failed."),
        chunk("x is undefined"),
      ]),
    ).toBe(false)
  })
})
