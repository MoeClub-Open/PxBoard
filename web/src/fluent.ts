import {
  createDarkTheme,
  createLightTheme,
  webDarkTheme,
  webLightTheme,
  type BrandVariants,
  type Theme,
} from '@fluentui/react-components'

// Fluent's brand ramp has sixteen steps. Keep the Web defaults for the standard blue.
export const accents = {
  blue: ['蓝色', ''],
  violet: [
    '紫色',
    '201238 2d174f 391c67 46217e 512699 5e30ad 6b3cc1 7749d0 8860db 9e7be5 ad90eb bca4ef cbb9f4 d9cbf8 e7ddfb f5f0fe',
  ],
  green: [
    '绿色',
    '001b12 00281a 003522 00432c 005135 005f3e 006b47 007855 148c66 32a27c 51b391 72c4a6 91d2ba b1e1ce cfefe2 e9f8f1',
  ],
  cyan: [
    '青色',
    '001a1e 00262b 003138 003e46 004b55 005865 006573 00717f 188795 349fae 51b1bd 72c2cc 91d1d9 b2e0e6 d0eef2 eaf8fa',
  ],
  amber: [
    '橙色',
    '271306 3d1d08 53260b 69300d 7e390f 90420e a14b0b b15309 c96818 e08a3e e99f5c f0b37b f5c799 f9d8b8 fce8d6 fef4eb',
  ],
  rose: [
    '玫红',
    '2b0d1d 41132a 561836 6a1b41 81214f 95255a a92a66 ba2e72 cf4b87 de71a2 e58ab3 eca2c4 f1bad5 f6cfe2 fae1ed fdf1f7',
  ],
} as const

export function webTheme(color: keyof typeof accents, dark: boolean) {
  if (color === 'blue') return dark ? webDarkTheme : webLightTheme
  const ramp = Object.fromEntries(
    accents[color][1].split(' ').map((hex, i) => [(i + 1) * 10, '#' + hex]),
  ) as BrandVariants
  return dark ? createDarkTheme(ramp) : createLightTheme(ramp)
}

// Body portals sit outside the provider. Publish the same values for page CSS there.
export function pageTokens(t: Theme) {
  return {
    bg: t.colorNeutralBackground2,
    surface: t.colorNeutralBackground1,
    elevated: t.colorNeutralBackground1,
    fill: t.colorNeutralBackground3,
    border: t.colorNeutralStroke1,
    'border-soft': t.colorNeutralStroke2,
    text: t.colorNeutralForeground1,
    secondary: t.colorNeutralForeground2,
    muted: t.colorNeutralForeground3,
    primary: t.colorBrandBackground,
    'primary-hover': t.colorBrandForegroundLinkHover,
    'primary-soft': t.colorBrandBackground2,
    'primary-border': t.colorBrandStroke2,
    'primary-text': t.colorBrandForeground1,
    success: t.colorStatusSuccessForeground1,
    error: t.colorStatusDangerForeground1,
    font: t.fontFamilyBase,
    mono: t.fontFamilyMonospace,
    shadow: t.shadow16,
    'shadow-sm': t.shadow2,
    focus: t.colorStrokeFocus2,
  }
}
