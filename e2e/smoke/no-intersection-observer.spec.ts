/**
 * Browsers and webviews without IntersectionObserver: pages render, show
 * their content and never throw (src/util/intersectionObserver.ts).
 * Before the fallback, /blueprints and /missions (infinite scroll) and org
 * pages (MUI scrollable tabs) fell to the error page.
 */
import type { Page } from "@playwright/test"
import { expect, main, test, waitForReady } from "../support/test"
import { LISTINGS } from "../support/marketFixtures"
import { FIXTURE } from "../../src/router/__tests__/regression/fixtures"

const [RIFLE] = LISTINGS

/** Uncaught errors, and render errors React Router caught. */
function collectErrors(page: Page) {
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (
      message.type() === "error" &&
      /IntersectionObserver/.test(message.text())
    )
      errors.push(message.text())
  })
  return errors
}

test.describe("without IntersectionObserver", () => {
  test.beforeEach(async ({ page }) => {
    // Runs before any page script, like a browser that never had it
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, "IntersectionObserver")
      Reflect.deleteProperty(window, "IntersectionObserverEntry")
    })
  })

  for (const [name, path] of [
    ["home", "/"],
    ["market list", "/market"],
    ["listing page", `/market/${RIFLE.id}`],
  ] as const) {
    test(`${name} renders its content`, async ({ page }) => {
      const errors = collectErrors(page)
      await page.goto(path)
      await waitForReady(page)
      await expect(main(page).getByText(RIFLE.title).first()).toBeVisible()
      expect(errors).toEqual([])
    })
  }

  for (const [name, path] of [
    ["blueprints (infinite scroll)", "/blueprints"],
    ["missions (infinite scroll)", "/missions"],
    ["org page (scrollable tabs)", `/contractor/${FIXTURE.orgId}`],
  ] as const) {
    test(`${name} renders`, async ({ page }) => {
      const errors = collectErrors(page)
      await page.goto(path)
      await page.waitForLoadState("networkidle")
      await expect(main(page)).toBeVisible()
      expect(errors).toEqual([])
    })
  }
})
