// Kimolo Mail theme. A familiar webmail look: soft blue-grey page, white
// content panel, blue accent. Change colours here; every component reads
// them through Naive UI overrides or the --km-* CSS variables.
import type { GlobalThemeOverrides } from 'naive-ui'

export const palette = {
  light: {
    bg: '#f6f8fc',
    surface: '#ffffff',
    raised: '#ffffff',
    field: '#eaf1fb',
    fieldFocus: '#ffffff',
    line: '#dadce0',
    lineSoft: '#eceff1',
    text: '#1f1f1f',
    muted: '#444746',
    faint: '#747775',
    accent: '#0b57d0',
    accentHover: '#0842a0',
    accentPressed: '#062e6f',
    accentSoft: '#d3e3fd',
    onAccent: '#ffffff',
    selected: '#c2e7ff',
    hover: 'rgba(68, 71, 70, 0.08)',
    rowRead: '#f2f6fc',
    rowUnread: '#ffffff',
    rowShadow: 'inset 1px 0 0 #dadce0, inset -1px 0 0 #dadce0, 0 1px 2px 0 rgba(60,64,67,.3), 0 1px 3px 1px rgba(60,64,67,.15)',
    compose: '#c2e7ff',
    onCompose: '#001d35',
    star: '#e8a400',
    chip: '#e8f0fe',
    onChip: '#0b57d0',
    snackbar: '#1f1f1f',
    onSnackbar: '#f2f2f2',
    snackbarAction: '#a8c7fa',
    error: '#b3261e',
    warning: '#b06000',
    success: '#146c2e',
    info: '#0b57d0',
    segment: '#ffffff',
    switchOn: '#0b57d0',
    switchOff: '#747775',
    secondary: '#e9eef6',
    secondaryHover: '#dde3ea',
    shadow: '0 1px 3px 0 rgba(60,64,67,.3), 0 4px 8px 3px rgba(60,64,67,.15)',
  },
  dark: {
    bg: '#141414',
    surface: '#1f1f1f',
    raised: '#2d2e30',
    field: '#2d2e30',
    fieldFocus: '#3c3d3f',
    line: '#444746',
    lineSoft: '#2f3133',
    text: '#e3e3e3',
    muted: '#c4c7c5',
    faint: '#8e918f',
    accent: '#a8c7fa',
    accentHover: '#c2d7fb',
    accentPressed: '#7cacf8',
    accentSoft: '#004a77',
    onAccent: '#062e6f',
    selected: '#004a77',
    hover: 'rgba(227, 227, 227, 0.08)',
    rowRead: '#1f1f1f',
    rowUnread: '#2a2b2d',
    rowShadow: 'inset 1px 0 0 #444746, inset -1px 0 0 #444746, 0 1px 2px 0 rgba(0,0,0,.6), 0 1px 3px 1px rgba(0,0,0,.3)',
    compose: '#004a77',
    onCompose: '#c2e7ff',
    star: '#fdd663',
    chip: '#0f3e66',
    onChip: '#c2e7ff',
    snackbar: '#e3e3e3',
    onSnackbar: '#1f1f1f',
    snackbarAction: '#0b57d0',
    error: '#f2b8b5',
    warning: '#fdd663',
    success: '#6dd58c',
    info: '#a8c7fa',
    segment: '#3c3d3f',
    switchOn: '#a8c7fa',
    switchOff: '#8e918f',
    secondary: '#2d2e30',
    secondaryHover: '#3c3d3f',
    shadow: '0 1px 3px 0 rgba(0,0,0,.6), 0 4px 8px 3px rgba(0,0,0,.3)',
  },
} as const

export type Mode = keyof typeof palette

export const radius = { sm: '4px', md: '8px', lg: '16px', pill: '999px' }
export const space = { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '24px', 6: '32px', 7: '48px' }
export const font = {
  // Roboto if the system has it, otherwise the platform UI font. Nothing is downloaded.
  body: "Roboto, 'Segoe UI', system-ui, -apple-system, 'Helvetica Neue', Arial, sans-serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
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
