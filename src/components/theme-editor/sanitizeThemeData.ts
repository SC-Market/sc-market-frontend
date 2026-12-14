import { type ThemeOptions } from "@mui/material"
import {
  isSafeColor,
  sanitizeOrgPalette,
  sanitizeOrgThemeMode,
} from "../../hooks/styles/theme/sanitizeOrgTheme"

/**
 * Whether a string is an allowed theme colour: #hex (3/4/6/8 digits),
 * rgb[a]()/hsl[a]() with numeric arguments only, or a CSS named colour.
 * The whole value must match; `rgb(0,0,0);}body{…}` is rejected.
 */
export function isValidColor(value: unknown): boolean {
  return isSafeColor(value)
}

/** The palette with unknown groups and non-colour values dropped. */
export function sanitizePalette(
  obj: Record<string, unknown>,
): Record<string, unknown> {
  return sanitizeOrgPalette(obj)
}

/**
 * One mode of an org theme, reduced to the allowlist (see sanitizeOrgTheme):
 * colours, radii, nav kind and Paper/Card variant/elevation. Anything else,
 * such as other defaultProps, is dropped before createTheme.
 */
export function sanitizeThemeData(data: ThemeOptions): ThemeOptions {
  return sanitizeOrgThemeMode(data)
}
