import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  FluentProvider,
  Popover,
  PopoverTrigger,
  PopoverSurface,
  Radio,
  RadioGroup,
  SwatchPicker,
  ColorSwatch,
  Button,
  Tooltip,
} from '@fluentui/react-components'
import { Color20Regular } from '@fluentui/react-icons'
import { FeedbackProvider } from './components/Feedback'
import { accents, webTheme, pageTokens } from './fluent'
type Color = keyof typeof accents
type Mode = 'system' | 'light' | 'dark'

// Derive the six preview colors once, independently of the active light/dark palette.
const swatches = Object.entries(accents).map(([value, [label]]) => ({
  value,
  label,
  color: webTheme(value as Color, false).colorBrandBackground,
}))

function savedMode(): Mode {
  const value = localStorage.getItem('px-theme')
  return value === 'light' || value === 'dark' ? value : 'system'
}
function savedColor(): Color {
  const value = localStorage.getItem('px-accent') as Color
  return Object.hasOwn(accents, value) ? value : 'blue'
}

const AppearanceContext = createContext({
  mode: 'system' as Mode,
  color: 'blue' as Color,
  setMode: (_value: Mode) => {},
  setColor: (_value: Color) => {},
})

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [mode, updateMode] = useState(savedMode)
  const [color, updateColor] = useState(savedColor)
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const dark = mode === 'dark' || (mode === 'system' && systemDark)
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const changed = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    const stored = (event: StorageEvent) => {
      if (event.key === 'px-theme' || event.key === 'px-accent' || event.key === null) {
        updateMode(savedMode())
        updateColor(savedColor())
      }
    }
    query.addEventListener('change', changed)
    window.addEventListener('storage', stored)
    return () => {
      query.removeEventListener('change', changed)
      window.removeEventListener('storage', stored)
    }
  }, [])
  const token = useMemo(() => webTheme(color, dark), [color, dark])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = dark ? 'dark' : 'light'
    root.dataset.accent = color
    root.style.colorScheme = dark ? 'dark' : 'light'
    for (const [name, value] of Object.entries(pageTokens(token)))
      root.style.setProperty('--px-' + name, value)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', token.colorNeutralBackground1)
  }, [color, dark, token])
  return (
    <AppearanceContext.Provider
      value={{
        mode,
        color,
        setMode(value) {
          localStorage.setItem('px-theme', value)
          updateMode(value)
        },
        setColor(value) {
          localStorage.setItem('px-accent', value)
          updateColor(value)
        },
      }}
    >
      <FluentProvider theme={token}>
        <FeedbackProvider>{children}</FeedbackProvider>
      </FluentProvider>
    </AppearanceContext.Provider>
  )
}

export function AppearanceButton({ className = '' }: { className?: string }) {
  const { mode, color, setMode, setColor } = useContext(AppearanceContext)
  return (
    <Popover positioning="below-end" withArrow={false}>
      <PopoverTrigger disableButtonEnhancement>
        <Button
          appearance="subtle"
          className={className}
          icon={<Color20Regular />}
          aria-label="外观设置"
          title="外观设置"
        />
      </PopoverTrigger>
      <PopoverSurface className="appearance-settings" aria-label="外观设置">
        <strong>显示模式</strong>
        <RadioGroup
          layout="horizontal"
          aria-label="显示模式"
          value={mode}
          onChange={(_, data) => setMode(data.value as Mode)}
        >
          <Radio value="light" label="浅色" />
          <Radio value="dark" label="深色" />
          <Radio value="system" label="自动" />
        </RadioGroup>
        <strong>主题色</strong>
        <SwatchPicker
          aria-label="主题色"
          shape="circular"
          size="medium"
          selectedValue={color}
          onSelectionChange={(_, data) => setColor(data.selectedValue as Color)}
        >
          {swatches.map(({ value, label, color }) => (
            <Tooltip key={value} content={label} relationship="label">
              <ColorSwatch value={value} color={color} aria-label={label} />
            </Tooltip>
          ))}
        </SwatchPicker>
      </PopoverSurface>
    </Popover>
  )
}
