// Kimolo Mail theme. A familiar webmail layout in the kimolo panel's colours:
// near-black with grey panels in the dark theme, off-white paper in the light
// one, one blue accent. Change colours here; every component reads
// them through Naive UI overrides or the --km-* CSS variables.
import type { GlobalThemeOverrides } from 'naive-ui'

export const palette = {
  light: {
    bg: '#fbfbfa',
    surface: '#ffffff',
    raised: '#ffffff',
    field: '#f1f1ee',
    fieldFocus: '#ffffff',
    line: '#d6d6d0',
    lineSoft: '#e9e9e5',
    text: '#1f1f1f',
    muted: '#55554f',
    faint: '#74746e',
    accent: '#2563eb',
    accentHover: '#1d4ed8',
    accentPressed: '#1e40af',
    accentSoft: '#eaf1fe',
    onAccent: '#ffffff',
    selected: '#cfe0ff',
    hover: 'rgba(68, 71, 70, 0.08)',
    rowRead: '#f5f5f2',
    rowUnread: '#ffffff',
    rowShadow: 'inset 1px 0 0 #d6d6d0, inset -1px 0 0 #d6d6d0, 0 1px 2px 0 rgba(0,0,0,.2), 0 1px 3px 1px rgba(0,0,0,.1)',
    compose: '#2563eb',
    onCompose: '#ffffff',
    star: '#e8a400',
    chip: '#eaf1fe',
    onChip: '#1d4ed8',
    snackbar: '#1f1f1f',
    onSnackbar: '#f2f2f2',
    snackbarAction: '#8ab4ff',
    error: '#c92a1e',
    warning: '#a86400',
    success: '#18864b',
    info: '#2563eb',
    segment: '#ffffff',
    switchOn: '#2563eb',
    switchOff: '#74746e',
    secondary: '#f1f1ee',
    secondaryHover: '#e9e9e5',
    shadow: '0 1px 3px 0 rgba(60,64,67,.3), 0 4px 8px 3px rgba(60,64,67,.15)',
  },
  dark: {
    bg: '#050507',
    surface: '#17171a',
    raised: '#1f1f23',
    field: '#111114',
    fieldFocus: '#1f1f23',
    line: '#34343a',
    lineSoft: '#27272c',
    text: '#ecebe6',
    muted: '#b3b1a8',
    faint: '#8a8880',
    accent: '#8ab4ff',
    accentHover: '#b6d0ff',
    accentPressed: '#6b9dfa',
    accentSoft: '#1f2f4b',
    onAccent: '#06122b',
    selected: '#1f2f4b',
    hover: 'rgba(236, 235, 230, 0.07)',
    rowRead: '#17171a',
    rowUnread: '#1f1f23',
    rowShadow: 'inset 1px 0 0 #34343a, inset -1px 0 0 #34343a, 0 1px 2px 0 rgba(0,0,0,.6), 0 1px 3px 1px rgba(0,0,0,.3)',
    compose: '#2563eb',
    onCompose: '#ffffff',
    star: '#fdba74',
    chip: '#1f2f4b',
    onChip: '#b6d0ff',
    snackbar: '#ecebe6',
    onSnackbar: '#1f1e1d',
    snackbarAction: '#2563eb',
    error: '#ff6b61',
    warning: '#fdba74',
    success: '#22c55e',
    info: '#8ab4ff',
    segment: '#34343a',
    switchOn: '#3b82f6',
    switchOff: '#55554f',
    secondary: '#1f1f23',
    secondaryHover: '#2a2a2f',
    shadow: '0 1px 3px 0 rgba(0,0,0,.6), 0 4px 8px 3px rgba(0,0,0,.3)',
  },
} as const

export type Mode = keyof typeof palette

export const radius = { sm: '4px', md: '8px', lg: '16px', pill: '999px' }
export const space = { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '24px', 6: '32px', 7: '48px' }
export const font = {
  // Inter if the system has it, otherwise the platform UI font. Nothing is downloaded.
  body: "Inter, ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  mono: "ui-monospace, 'Cascadia Mono', 'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace",
  sm: '12px', md: '14px', lg: '16px', xl: '22px', xxl: '28px',
}
export const layout = { topBar: '64px', sidebar: '256px', control: '36px', controlLarge: '44px' }

export const themeOverrides = (mode: Mode): GlobalThemeOverrides => {
  const c = palette[mode]
  const set = (name: string, base: string, hover: string, pressed: string) => ({
    [`${name}Color`]: base, [`${name}ColorHover`]: hover, [`${name}ColorPressed`]: pressed, [`${name}ColorSuppl`]: hover,
  })
  return {
    common: {
      ...set('primary', c.accent, c.accentHover, c.accentPressed),
      ...set('info', c.info, c.info, c.info),
      ...set('success', c.success, c.success, c.success),
      ...set('warning', c.warning, c.warning, c.warning),
      ...set('error', c.error, c.error, c.error),
      bodyColor: c.bg,
      cardColor: c.surface,
      modalColor: c.surface,
      popoverColor: c.raised,
      tableColor: c.surface,
      tableColorStriped: c.rowRead,
      tableHeaderColor: c.surface,
      inputColor: c.surface,
      actionColor: c.rowRead,
      hoverColor: c.hover,
      borderColor: c.line,
      dividerColor: c.lineSoft,
      textColorBase: c.text,
      textColor1: c.text,
      textColor2: c.text,
      textColor3: c.muted,
      placeholderColor: c.faint,
      fontFamily: font.body,
      fontFamilyMono: font.mono,
      fontSize: font.md,
      fontSizeMedium: font.md,
      fontSizeLarge: font.lg,
      borderRadius: radius.md,
      borderRadiusSmall: radius.sm,
      heightMedium: layout.control,
      heightLarge: layout.controlLarge,
      boxShadow2: c.shadow,
    },
    Button: {
      fontWeight: '500',
      borderRadiusMedium: radius.pill, borderRadiusSmall: radius.pill, borderRadiusLarge: radius.pill, borderRadiusTiny: radius.pill,
      colorSecondary: c.secondary, colorSecondaryHover: c.secondaryHover, colorSecondaryPressed: c.secondaryHover,
      textColorPrimary: c.onAccent, textColorHoverPrimary: c.onAccent, textColorPressedPrimary: c.onAccent, textColorFocusPrimary: c.onAccent,
    },
    Card: { color: c.surface, colorEmbedded: c.surface, colorModal: c.surface, borderColor: c.lineSoft, borderRadius: radius.lg, titleFontWeight: '500', titleFontSizeMedium: font.lg },
    Layout: { color: 'transparent', headerColor: 'transparent' },
    List: { color: 'transparent', colorHover: c.hover, borderColor: c.lineSoft },
    Tabs: { tabFontWeightActive: '500', tabTextColorActiveLine: c.accent, barColor: c.accent, tabTextColorLine: c.muted, tabColor: 'transparent', tabBorderColor: c.lineSoft, colorSegment: c.secondary, tabColorSegment: c.segment, tabBorderRadius: radius.pill },
    Tag: { borderRadius: radius.sm },
    Checkbox: { borderRadius: '2px', colorChecked: c.accent, borderChecked: `1px solid ${c.accent}`, checkMarkColor: c.onAccent },
    Input: { boxShadowFocus: 'none', borderRadius: radius.sm },
    InternalSelection: { boxShadowFocus: 'none', boxShadowActive: 'none', borderRadius: radius.sm },
    Switch: { railColor: c.switchOff, railColorActive: c.switchOn },
    Alert: { borderRadius: radius.md },
    Dialog: { borderRadius: '28px', color: c.raised },
    Drawer: { color: c.surface },
    Dropdown: { borderRadius: radius.sm, optionHeightMedium: '36px', color: c.raised },
    Popover: { borderRadius: radius.md, color: c.raised },
    Menu: { itemTextColorActive: c.text, itemColorActive: c.accentSoft, itemColorActiveHover: c.accentSoft, itemIconColorActive: c.text, borderRadius: radius.pill },
    Tooltip: { color: mode === 'light' ? '#3c4043' : '#e3e3e3', textColor: mode === 'light' ? '#ffffff' : '#1f1f1f', borderRadius: radius.sm },
  }
}

// The same tokens as CSS variables, for hand-written styles (set on <html>).
export const cssVars = (mode: Mode): Record<string, string> => {
  const c = palette[mode]
  const vars: Record<string, string> = {}
  for (const [k, v] of Object.entries(c)) vars[`--km-${k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}`] = v
  for (const [k, v] of Object.entries(radius)) vars[`--km-radius-${k}`] = v
  for (const [k, v] of Object.entries(space)) vars[`--km-space-${k}`] = v
  vars['--km-font-display'] = font.body
  vars['--km-font-body'] = font.body
  vars['--km-font-mono'] = font.mono
  vars['--km-top-bar'] = layout.topBar
  vars['--km-sidebar'] = layout.sidebar
  vars['--km-max-width'] = '1240px'
  return vars
}
