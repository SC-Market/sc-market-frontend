import React from "react"
import { render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { ThemeProvider, createTheme } from "@mui/material/styles"
import { describe, expect, it, vi } from "vitest"
import { MobileListingRow } from "../MobileListingRow"
import type { MyListingItem } from "../../../../../store/api/v2/market"

vi.mock("react-i18next", async (importOriginal) =>
  (await import("../../../../../test/mocks/reactI18next")).mockReactI18next(
    importOriginal,
  ),
)

const theme = createTheme({
  layoutSpacing: { layout: 2, component: 1, text: 1, compact: 0.5 },
})

function listing(status: string): MyListingItem {
  return {
    listing_id: "30700000-0000-4000-8000-000000000001",
    title: "Pristine Medal",
    status,
    created_at: "2026-11-01T00:00:00Z",
    updated_at: "2026-11-01T00:00:00Z",
    variant_count: 1,
    quantity_available: 1,
    price_min: 1000,
    price_max: 1000,
  }
}

function renderRow(status: string) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <MobileListingRow
          listing={listing(status)}
          onEdit={vi.fn()}
          onArchive={vi.fn()}
        />
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe("MobileListingRow", () => {
  it("offers quick edit on an active listing", () => {
    renderRow("active")
    expect(
      screen.getByRole("button", { name: /quick ?edit/i }),
    ).toBeInTheDocument()
  })

  // Sold is final: no edit (the API refuses it), archived likewise
  it.each(["sold", "cancelled"])(
    "offers no quick edit on a %s listing",
    (status) => {
      renderRow(status)
      expect(screen.queryByRole("button", { name: /quick ?edit/i })).toBeNull()
    },
  )
})
