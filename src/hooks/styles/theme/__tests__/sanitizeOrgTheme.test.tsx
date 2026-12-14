/**
 * Org theme allowlist (../sanitizeOrgTheme.ts), from the 2026-12 security
 * review (F-SF1, F-SF5): stored theme_data must not reach MUI with props
 * other than Paper/Card variant/elevation, or palette values that aren't
 * plain colours.
 */
import { describe, expect, it } from "vitest"
import { renderToString } from "react-dom/server"
import { Card, Paper, ThemeProvider } from "@mui/material"
import { buildOrgTheme } from "../../themeCache"
import {
  isSafeColor,
  sanitizeOrgThemeData,
  sanitizeOrgThemeMode,
} from "../sanitizeOrgTheme"
import {
  isValidColor,
  sanitizeThemeData,
} from "../../../../components/theme-editor/sanitizeThemeData"

const VALID = {
  dark: {
    navKind: "elevation",
    borderRadius: { topLevel: 4, button: 2, chip: 1, image: 3 },
    borderRadiusUnit: "px",
    components: {
      MuiPaper: { defaultProps: { variant: "elevation", elevation: 4 } },
      MuiCard: { defaultProps: { variant: "outlined" } },
    },
    palette: {
      mode: "dark",
      text: { primary: "#ffffff", secondary: "#6a7282" },
      action: { hover: "#2c5278e6", selected: "rgba(122, 146, 170, 0.2)" },
      outline: { main: "#364153" },
      primary: { dark: "#2c5278e6", main: "#2c5278", contrastText: "#fff" },
      secondary: { main: "hsl(210 45% 74%)" },
      common: { focus: "hsla(210, 45%, 74%, 0.5)" },
      background: {
        paper: "#1d2735",
        navbar: "#1d2735",
        default: "#1e2939",
        sidebar: "rgb(29 39 53 / 90%)",
        imageOverlay: "transparent",
      },
    },
  },
  light: {
    navKind: "outlined",
    palette: {
      text: { primary: "#101828", secondary: "#6a7282" },
      outline: { main: "#e5e7eb" },
      primary: { main: "#263d55", contrastText: "white" },
      background: { paper: "#ffffff", default: "#ffffff" },
    },
  },
}

const IFRAME_PAYLOAD = {
  light: {},
  dark: {
    components: {
      MuiPaper: {
        defaultProps: {
          component: "iframe",
          srcDoc: "<script>window.__pwned = 1</script>",
        },
      },
      MuiCard: {
        defaultProps: {
          as: "iframe",
          srcDoc: "<script></script>",
          elevation: 2,
        },
        styleOverrides: { root: { background: "url(https://evil.example/x)" } },
      },
      MuiButton: { defaultProps: { href: "javascript:alert(1)" } },
    },
  },
}

const CSS_PAYLOADS = [
  "#000;}body{background:url(https://evil.example/x)}a{",
  "rgb(0,0,0);}body{background:url(https://evil.example/x)}a{",
  "rgb(0,0,0)",
  "url(https://evil.example/x)",
  "linear-gradient(45deg, #cb5cff, #9c61f8)",
  "var(--x)",
  "expression(alert(1))",
  "rgb(0, 0, calc(1))",
  "red;",
  "#00000",
  "<script>",
]

describe("isSafeColor / isValidColor", () => {
  it.each([
    "#fff",
    "#ffff",
    "#1d2735",
    "#2c5278e6",
    "rgb(1, 2, 3)",
    "rgba(1, 2, 3, 0.5)",
    "rgb(29 39 53 / 90%)",
    "hsl(210, 45%, 74%)",
    "hsla(210deg 45% 74% / .5)",
    "white",
    "RebeccaPurple",
    "transparent",
  ])("accepts %s", (c) => {
    expect(isSafeColor(c)).toBe(true)
    expect(isValidColor(c)).toBe(true)
  })

  it.each(CSS_PAYLOADS.filter((c) => c !== "rgb(0,0,0)"))("rejects %s", (c) => {
    expect(isSafeColor(c)).toBe(false)
    expect(isValidColor(c)).toBe(false)
  })

  it("rejects non-strings and unknown words", () => {
    for (const v of [undefined, null, 0, {}, [], "", "notacolor", "inherit"]) {
      expect(isSafeColor(v)).toBe(false)
    }
  })
})

describe("sanitizeOrgThemeMode", () => {
  it("leaves a valid theme unchanged", () => {
    expect(sanitizeOrgThemeData(VALID)).toEqual(VALID)
    expect(sanitizeThemeData(VALID.dark as never)).toEqual(VALID.dark)
  })

  it("drops the iframe/srcDoc defaultProps payload", () => {
    const dark = sanitizeOrgThemeMode(IFRAME_PAYLOAD.dark)
    expect(dark.components).toEqual({
      MuiPaper: { defaultProps: {} },
      MuiCard: { defaultProps: { elevation: 2 } },
    })
    expect(JSON.stringify(dark)).not.toMatch(/iframe|srcDoc|script|evil|href/)
  })

  it("drops out-of-range variant and elevation", () => {
    const out = sanitizeOrgThemeMode({
      components: {
        MuiPaper: { defaultProps: { variant: "iframe", elevation: 25 } },
        MuiCard: { defaultProps: { variant: "outlined", elevation: 1.5 } },
      },
    })
    expect(out.components).toEqual({
      MuiPaper: { defaultProps: {} },
      MuiCard: { defaultProps: { variant: "outlined" } },
    })
  })

  it.each(CSS_PAYLOADS.filter((c) => c !== "rgb(0,0,0)"))(
    "drops palette value %s",
    (c) => {
      const out = sanitizeOrgThemeMode({
        palette: {
          background: { default: c, paper: "#111111" },
          primary: { main: c },
        },
      })
      expect(out.palette).toEqual({
        background: { paper: "#111111" },
        primary: {},
      })
    },
  )

  it("drops unknown keys, palette groups and nested values", () => {
    const out = sanitizeOrgThemeMode({
      typography: { fontFamily: "x" },
      shape: { borderRadius: 99 },
      navKind: "<b>",
      borderRadiusUnit: "px;}",
      borderRadius: { topLevel: "4px;}", button: -1, chip: 2, other: 1 },
      palette: {
        mode: "neon",
        error: { main: "#ff0000" },
        primary: { main: { nested: "#fff" }, light: "#ffffff" },
        background: "#000000",
      },
    })
    expect(out).toEqual({
      borderRadius: { chip: 2 },
      palette: { primary: { light: "#ffffff" } },
    })
  })

  it("tolerates junk input", () => {
    for (const v of [null, undefined, "x", 1, []]) {
      expect(sanitizeOrgThemeMode(v)).toEqual({})
    }
    expect(sanitizeOrgThemeData(null)).toEqual({ light: {}, dark: {} })
  })
})

describe("buildOrgTheme with a malicious stored theme", () => {
  it("renders Paper and Card as plain divs, not iframes", () => {
    const theme = buildOrgTheme(IFRAME_PAYLOAD as never, "dark")
    const html = renderToString(
      <ThemeProvider theme={theme}>
        <Paper>p</Paper>
        <Card>c</Card>
      </ThemeProvider>,
    )
    expect(html).not.toMatch(/iframe|srcdoc|script/i)
    expect(html).toMatch(/<div class="MuiPaper-root/)
  })

  it("never puts an injected palette string into the theme", () => {
    const theme = buildOrgTheme(
      {
        light: {},
        dark: {
          palette: {
            background: { default: CSS_PAYLOADS[0], paper: CSS_PAYLOADS[1] },
          },
        },
      } as never,
      "dark",
    )
    const values = JSON.stringify(theme.palette)
    expect(values).not.toMatch(/evil|url\(|;\}/)
    expect(theme.palette.background.default).toBe("#0b0f1a") // site default
    expect(theme.palette.background.paper).toBe("#111828")
  })

  it("builds a valid theme with its colours as saved", () => {
    const theme = buildOrgTheme(structuredClone(VALID) as never, "dark")
    expect(theme.palette.background.default).toBe("#1e2939")
    expect(theme.palette.background.sidebar).toBe("rgb(29 39 53 / 90%)")
    expect(theme.palette.text.primary).toBe("#ffffff")
    expect(theme.palette.divider).toBe("#364153")
    expect(theme.components?.MuiPaper?.defaultProps).toMatchObject({
      variant: "elevation",
      elevation: 4,
    })
  })
})
