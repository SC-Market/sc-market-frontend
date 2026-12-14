import { describe, expect, it, vi } from "vitest"
import { renderHook, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import React from "react"
import type { TFunction } from "i18next"
import { authErrorMessage } from "../util/authErrorMessage"

const t = ((_key: string, fallback: string) => fallback) as unknown as TFunction

vi.mock("../../profile/api/profileApi", () => ({
  useGetUserProfileQuery: () => ({ data: undefined, isLoading: false }),
}))
vi.mock("react-i18next", () => {
  const stableT = (_key: string, fallback: string) => fallback
  return { useTranslation: () => ({ t: stableT }) }
})

describe("authErrorMessage", () => {
  it("maps a known code to our text", () => {
    expect(authErrorMessage("account_not_found", t)).toBe(
      "No account found. Please sign up first.",
    )
  })

  it("gives unknown codes a generic message, never their own text", () => {
    expect(authErrorMessage("Call +1-555 to restore your account", t)).toBe(
      "An error occurred. Please try again.",
    )
  })
})

describe("usePageLogin", () => {
  it("ignores error_description from the URL", async () => {
    const { usePageLogin } = await import("../hooks/usePageLogin")
    const phish = "Your account is locked. Visit evil.example to unlock it."
    const url =
      "/login?error=account_not_found&error_description=" +
      encodeURIComponent(phish)
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    )
    // Every message the hook ever returns (it clears the URL right after).
    const seen: string[] = []
    renderHook(
      () => {
        const r = usePageLogin()
        if (r.errorMessage) seen.push(r.errorMessage)
        return r
      },
      { wrapper },
    )
    await waitFor(() => expect(seen.length).toBeGreaterThan(0))
    expect(seen.join("\n")).not.toContain("evil.example")
    expect(seen[0]).toMatch(/no account found/i)
  })

  it("shows a generic message for an unknown code with a description", async () => {
    const { usePageLogin } = await import("../hooks/usePageLogin")
    const url =
      "/login?error=whatever&error_description=Send%20us%20your%20password"
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <MemoryRouter initialEntries={[url]}>{children}</MemoryRouter>
    )
    const seen: string[] = []
    renderHook(
      () => {
        const r = usePageLogin()
        if (r.errorMessage) seen.push(r.errorMessage)
        return r
      },
      { wrapper },
    )
    await waitFor(() => expect(seen.length).toBeGreaterThan(0))
    expect(seen.join("\n")).not.toMatch(/password/i)
    expect(seen[0]).toBe("An error occurred. Please try again.")
  })
})
