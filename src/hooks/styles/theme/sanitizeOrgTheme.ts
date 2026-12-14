/**
 * Strict allowlist for org themes (white-label), run before createTheme.
 *
 * Org officers write theme_data through the API, and it reaches MUI on the
 * storefront host and in the theme editor preview. MUI merges
 * `components.*.defaultProps` into every Paper/Card (a `component: "iframe"`
 * plus `srcDoc` is script on our origin), and Emotion emits palette strings
 * verbatim into CSS (`#000;}body{background:url(...)}` is CSS injection). The
 * backend validates too; this is defence in depth, so a theme stored before
 * that check, or a tampered localStorage cache, still renders as a safe theme.
 *
 * Anything not on the allowlist is dropped, never thrown on.
 */
import { type ThemeOptions } from "@mui/material"

/** CSS named colours (CSS Color 4), lower case. */
const NAMED_COLORS = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black " +
    "blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse " +
    "chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta " +
    "darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite " +
    "forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green " +
    "greenyellow grey honeydew hotpink indianred indigo ivory khaki lavender " +
    "lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink " +
    "lightsalmon lightseagreen lightskyblue lightslategray lightslategrey " +
    "lightsteelblue lightyellow lime limegreen linen magenta maroon " +
    "mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen " +
    "mediumslateblue mediumspringgreen mediumturquoise mediumvioletred " +
    "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive " +
    "olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise " +
    "palevioletred papayawhip peachpuff peru pink plum powderblue purple " +
    "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey " +
    "snow springgreen steelblue tan teal thistle tomato turquoise violet " +
    "wheat white whitesmoke yellow yellowgreen transparent"
  ).split(" "),
)

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const NUM = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?(?:%|deg|rad|grad|turn)?`
const SEP = String.raw`(?:\s*,\s*|\s*\/\s*|\s+)`
/** rgb()/rgba()/hsl()/hsla() with 3 or 4 numeric arguments, nothing else. */
const COLOR_FN = new RegExp(
  String.raw`^(?:rgba?|hsla?)\(\s*${NUM}(?:${SEP}${NUM}){2,3}\s*\)$`,
  "i",
)

/** A palette value: #hex (3/4/6/8), numeric rgb[a]()/hsl[a](), or a named colour. */
export function isSafeColor(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 64) {
    return false
  }
  return (
    HEX.test(value) ||
    COLOR_FN.test(value) ||
    NAMED_COLORS.has(value.toLowerCase())
  )
}

const PALETTE_GROUPS = new Set([
  "primary",
  "secondary",
  "background",
  "text",
  "common",
  "outline",
  "action",
])

const isRecord = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v)

/** Keep only known palette groups, each holding colour strings only. */
export function sanitizeOrgPalette(palette: unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  if (!isRecord(palette)) return out
  for (const [key, value] of Object.entries(palette)) {
    if (key === "mode") {
      if (value === "light" || value === "dark") out.mode = value
      continue
    }
    if (!PALETTE_GROUPS.has(key) || !isRecord(value)) continue
    const group: Record<string, string> = {}
    for (const [leaf, color] of Object.entries(value)) {
      if (isSafeColor(color)) group[leaf] = color
    }
    out[key] = group
  }
  return out
}

const BORDER_RADIUS_KEYS = ["topLevel", "button", "chip", "image"] as const
const BORDER_RADIUS_UNITS = new Set(["px", "rem", "em", "%"])
const NAV_KINDS = new Set(["outlined", "elevation"])
const VARIANTS = new Set(["outlined", "elevation"])

function sanitizeDefaultProps(value: unknown): Record<string, unknown> | null {
  if (!isRecord(value) || !isRecord(value.defaultProps)) return null
  const src = value.defaultProps
  const props: Record<string, unknown> = {}
  if (typeof src.variant === "string" && VARIANTS.has(src.variant)) {
    props.variant = src.variant
  }
  if (
    typeof src.elevation === "number" &&
    Number.isInteger(src.elevation) &&
    src.elevation >= 0 &&
    src.elevation <= 24
  ) {
    props.elevation = src.elevation
  }
  return { defaultProps: props }
}

/** One mode's ThemeOptions, reduced to what the org theme editor can set. */
export function sanitizeOrgThemeMode(data: unknown): ThemeOptions {
  if (!isRecord(data)) return {}
  const out: Record<string, unknown> = {}

  if (data.palette !== undefined) out.palette = sanitizeOrgPalette(data.palette)

  if (typeof data.navKind === "string" && NAV_KINDS.has(data.navKind)) {
    out.navKind = data.navKind
  }

  if (
    typeof data.borderRadiusUnit === "string" &&
    BORDER_RADIUS_UNITS.has(data.borderRadiusUnit)
  ) {
    out.borderRadiusUnit = data.borderRadiusUnit
  }

  if (isRecord(data.borderRadius)) {
    const radius: Record<string, number> = {}
    for (const key of BORDER_RADIUS_KEYS) {
      const v = data.borderRadius[key]
      if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1000) {
        radius[key] = v
      }
    }
    out.borderRadius = radius
  }

  if (isRecord(data.components)) {
    const components: Record<string, unknown> = {}
    for (const name of ["MuiPaper", "MuiCard"] as const) {
      const comp = sanitizeDefaultProps(data.components[name])
      if (comp) components[name] = comp
    }
    out.components = components
  }

  return out as ThemeOptions
}

/** Both modes of a stored org theme. */
export function sanitizeOrgThemeData(data: unknown): {
  light: ThemeOptions
  dark: ThemeOptions
} {
  const obj = isRecord(data) ? data : {}
  return {
    light: sanitizeOrgThemeMode(obj.light),
    dark: sanitizeOrgThemeMode(obj.dark),
  }
}
