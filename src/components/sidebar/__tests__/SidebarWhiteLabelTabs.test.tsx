/** Custom tab links (F-SF7, 2026-12 security review): `//host` must not render as an in-app link. */
import React from "react"
import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { customTabKind, SidebarWhiteLabelTabs } from "../SidebarWhiteLabelTabs"
import type { SidebarConfigItem } from "../../../features/contractor/api/contractorV2Api"

describe("customTabKind", () => {
  it.each([
    ["/market", "internal"],
    ["/contractor/ACME?tab=about", "internal"],
    ["https://discord.gg/abc", "external"],
    ["//evil.example", null],
    ["//evil.example/login", null],
    ["/\\evil.example", null],
    ["javascript:alert(1)", null],
    ["http://insecure.example", null],
    ["market", null],
    ["/ma\nrket", null],
    ["", null],
  ])("%s -> %s", (path, kind) => {
    expect(customTabKind(path)).toBe(kind)
  })
})

describe("SidebarWhiteLabelTabs", () => {
  it("drops protocol-relative paths and keeps the others", () => {
    const tabs = [
      { sort_order: 0, custom_path: "/market", custom_label: "Shop" },
      { sort_order: 1, custom_path: "//evil.example", custom_label: "Evil" },
      {
        sort_order: 2,
        custom_path: "https://discord.gg/x",
        custom_label: "Discord",
      },
    ] as unknown as SidebarConfigItem[]
    render(
      <MemoryRouter>
        <SidebarWhiteLabelTabs
          customTabs={tabs}
          brandName="ACME"
          isActive={() => false}
          onNavigate={() => {}}
          itemSx={{} as never}
          sectionHeaderSx={{} as never}
        />
      </MemoryRouter>,
    )
    expect(screen.queryByText("Evil")).toBeNull()
    expect(screen.getByText("Shop").closest("a")?.getAttribute("href")).toBe(
      "/market",
    )
    const discord = screen.getByText("Discord").closest("a")
    expect(discord?.getAttribute("href")).toBe("https://discord.gg/x")
    expect(discord?.getAttribute("target")).toBe("_blank")
    expect(document.querySelector('a[href^="//"]')).toBeNull()
  })
})
