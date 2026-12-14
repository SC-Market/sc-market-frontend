import { type Theme, type ThemeOptions } from "@mui/material"
import {
  themeBase,
  mainThemeOptions,
  lightThemeOptions,
  createAppTheme,
} from "./Theme"
import { sanitizeOrgThemeMode } from "./theme/sanitizeOrgTheme"

const CACHE_PREFIX = "sc-market-org-theme-"
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

interface OrgThemeData {
  light: ThemeOptions
  dark: ThemeOptions
}

interface CachedTheme {
  theme_data: OrgThemeData
  favicon_url: string | null
  updated_at: string
  fetched_at: number
}

function getCached(orgId: string): CachedTheme | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + orgId)
    if (!raw) return null
    const cached: CachedTheme = JSON.parse(raw)
    if (Date.now() - cached.fetched_at > MAX_AGE_MS) {
      localStorage.removeItem(CACHE_PREFIX + orgId)
      return null
    }
    return cached
  } catch {
    return null
  }
}

export function getCachedOrgTheme(
  orgId: string,
  mode: "light" | "dark",
): Theme | null {
  const cached = getCached(orgId)
  if (!cached) return null
  try {
    return buildOrgTheme(cached.theme_data, mode)
  } catch {
    // MUI rejects colours it can't parse once the palette is built from the
    // org's options; drop the bad entry and use the site theme.
    clearCachedOrgTheme(orgId)
    return null
  }
}

export function getCachedFaviconUrl(orgId: string): string | null {
  return getCached(orgId)?.favicon_url ?? null
}

export function getCachedUpdatedAt(orgId: string): string | null {
  return getCached(orgId)?.updated_at ?? null
}

export function cacheOrgTheme(
  orgId: string,
  themeData: OrgThemeData,
  faviconUrl: string | null,
  updatedAt: string,
): void {
  try {
    const entry: CachedTheme = {
      theme_data: themeData,
      favicon_url: faviconUrl,
      updated_at: updatedAt,
      fetched_at: Date.now(),
    }
    localStorage.setItem(CACHE_PREFIX + orgId, JSON.stringify(entry))
  } catch {
    // localStorage full or unavailable — silently fail
  }
}

export function clearCachedOrgTheme(orgId: string): void {
  localStorage.removeItem(CACHE_PREFIX + orgId)
}

export function buildOrgTheme(
  themeData: OrgThemeData,
  mode: "light" | "dark",
): Theme {
  // Org-written data: keep only what the theme editor can set (colours,
  // radii, nav kind, Paper/Card variant and elevation) before MUI sees it.
  // This also copies it, so the API's frozen answer is never mutated.
  const saved = sanitizeOrgThemeMode(
    mode === "light" ? themeData?.light : themeData?.dark,
  )
  // Sync divider with outline.main so all border colors are consistent.
  // A copy: the API's answer is frozen (RTK Query), and assigning to it
  // threw, so a first visit (no localStorage cache yet) kept the site theme
  // until a reload.
  const palette = saved?.palette as
    | (ThemeOptions["palette"] & {
        outline?: { main?: string }
        divider?: string
      })
    | undefined
  const outlineMain = palette?.outline?.main
  const orgOptions: ThemeOptions | undefined =
    outlineMain && !palette?.divider
      ? { ...saved, palette: { ...palette, divider: outlineMain } }
      : saved
  const base =
    mode === "light"
      ? [themeBase, mainThemeOptions, lightThemeOptions, orgOptions]
      : [themeBase, mainThemeOptions, orgOptions]
  return createAppTheme(...base)
}
