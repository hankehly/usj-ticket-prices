/**
 * Controls for trying out looks on this computer: the Astryx themes, light or
 * dark, and where ads might go.
 *
 * Only the dev server loads this file. A built page never does, so no theme
 * but the page's own, and no ad placeholder, can reach a visitor.
 */

import '@astryxdesign/theme-stone/fonts.css'
import '@astryxdesign/theme-stone/theme.css'
import '@astryxdesign/theme-gothic/fonts.css'
import '@astryxdesign/theme-gothic/theme.css'
import '@astryxdesign/theme-chocolate/fonts.css'
import '@astryxdesign/theme-chocolate/theme.css'
import '@astryxdesign/theme-matcha/fonts.css'
import '@astryxdesign/theme-matcha/theme.css'
import '@astryxdesign/theme-butter/fonts.css'
import '@astryxdesign/theme-butter/theme.css'
import '@astryxdesign/theme-y2k/fonts.css'
import '@astryxdesign/theme-y2k/theme.css'
import './preview.css'

import { HStack } from '@astryxdesign/core/HStack'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Selector } from '@astryxdesign/core/Selector'
import { Text } from '@astryxdesign/core/Text'
import type { DefinedTheme, ThemeMode } from '@astryxdesign/core/theme'
import { butterTheme } from '@astryxdesign/theme-butter/built'
import { chocolateTheme } from '@astryxdesign/theme-chocolate/built'
import { gothicTheme } from '@astryxdesign/theme-gothic/built'
import { matchaTheme } from '@astryxdesign/theme-matcha/built'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { stoneTheme } from '@astryxdesign/theme-stone/built'
import { y2kTheme } from '@astryxdesign/theme-y2k/built'
import { type ReactNode, useState } from 'react'
import type { Language } from '../language'
import type { AdPlace, Look } from '../look'

/**
 * Every theme Astryx publishes. The page itself ships with Neutral. A theme
 * drawn in one mode only names it.
 */
const THEMES = {
  neutral: { name: 'Neutral', theme: neutralTheme },
  stone: { name: 'Stone', theme: stoneTheme },
  gothic: { name: 'Gothic (dark only)', theme: gothicTheme, onlyMode: 'dark' },
  chocolate: { name: 'Chocolate', theme: chocolateTheme },
  matcha: { name: 'Matcha', theme: matchaTheme },
  butter: { name: 'Butter', theme: butterTheme },
  y2k: { name: 'Y2K', theme: y2kTheme },
} satisfies Record<string, { name: string; theme: DefinedTheme; onlyMode?: ThemeMode }>

type ThemeName = keyof typeof THEMES

const MODES: Record<ThemeMode, string> = { system: 'System', light: 'Light', dark: 'Dark' }

/** How many ads to try, and the places each amount fills. */
const AD_PLANS = {
  off: { name: 'Off', places: [] },
  light: { name: 'Light', places: ['top', 'bottom'] },
  medium: { name: 'Medium', places: ['top', 'after-graph-2', 'side', 'bottom'] },
  heavy: {
    name: 'Heavy',
    places: ['top', 'after-graph-1', 'after-graph-2', 'after-graph-3', 'side', 'bottom', 'anchor'],
  },
} satisfies Record<string, { name: string; places: AdPlace[] }>

type AdPlan = keyof typeof AD_PLANS

/**
 * The shape of the ad at each place, as its size in pixels on a wide screen
 * and on a phone. They are the standard sizes ad networks sell. The sizes
 * themselves are set in preview.css; these are the words written on the box.
 */
const AD_SHAPES: Record<AdPlace, { shape: string; wide: string; narrow: string }> = {
  top: { shape: 'leaderboard', wide: '728 × 90', narrow: '320 × 100' },
  'after-graph-1': { shape: 'in-content', wide: '728 × 90', narrow: '300 × 250' },
  'after-graph-2': { shape: 'in-content', wide: '728 × 90', narrow: '300 × 250' },
  'after-graph-3': { shape: 'in-content', wide: '728 × 90', narrow: '300 × 250' },
  bottom: { shape: 'billboard', wide: '970 × 250', narrow: '300 × 250' },
  side: { shape: 'half-page', wide: '300 × 600', narrow: '300 × 600' },
  anchor: { shape: 'anchor', wide: '728 × 90', narrow: '320 × 50' },
}

/** The small word a real ad is labelled with. */
const AD_LABEL: Record<Language, string> = { en: 'Advertisement', ja: '広告' }

interface Choices {
  theme: ThemeName
  mode: ThemeMode
  ads: AdPlan
}

const FIRST_CHOICES: Choices = { theme: 'neutral', mode: 'system', ads: 'off' }
const STORED_AS = 'local-preview'

/** The choices made last time, so a reload keeps them. */
function storedChoices(): Choices {
  try {
    const stored: Partial<Choices> = JSON.parse(localStorage.getItem(STORED_AS) ?? '{}')
    return {
      theme: stored.theme && stored.theme in THEMES ? stored.theme : FIRST_CHOICES.theme,
      mode: stored.mode && stored.mode in MODES ? stored.mode : FIRST_CHOICES.mode,
      ads: stored.ads && stored.ads in AD_PLANS ? stored.ads : FIRST_CHOICES.ads,
    }
  } catch {
    return FIRST_CHOICES
  }
}

interface LocalPreviewProps {
  language: Language
  /** Draws the page in the look chosen. */
  children: (look: Look) => ReactNode
}

export default function LocalPreview({ language, children }: LocalPreviewProps) {
  const [choices, setChoices] = useState(storedChoices)
  const choose = (change: Partial<Choices>) => {
    const next = { ...choices, ...change }
    setChoices(next)
    try {
      localStorage.setItem(STORED_AS, JSON.stringify(next))
    } catch {
      // A browser that won't store the choices still shows them.
    }
  }

  const chosen: { theme: DefinedTheme; onlyMode?: ThemeMode } = THEMES[choices.theme]
  const { theme, onlyMode } = chosen
  const places: AdPlace[] = AD_PLANS[choices.ads].places

  return children({
    theme,
    mode: onlyMode ?? choices.mode,
    controls: (
      <div className="local-preview">
        <HStack align="center" gap={4} wrap="wrap">
          <Text weight="semibold">Local preview</Text>
          <HStack align="center" gap={2}>
            <Text>Theme</Text>
            <Selector
              label="Theme"
              isLabelHidden
              size="sm"
              width={200}
              options={Object.entries(THEMES).map(([value, { name }]) => ({ value, label: name }))}
              value={choices.theme}
              onChange={(value) => choose({ theme: value as ThemeName })}
            />
          </HStack>
          <HStack align="center" gap={2}>
            <Text>Mode</Text>
            <SegmentedControl
              label="Mode"
              size="sm"
              value={onlyMode ?? choices.mode}
              onChange={(value) => choose({ mode: value as ThemeMode })}
              isDisabled={onlyMode !== undefined}
            >
              {Object.entries(MODES).map(([value, name]) => (
                <SegmentedControlItem key={value} value={value} label={name} />
              ))}
            </SegmentedControl>
          </HStack>
          <HStack align="center" gap={2}>
            <Text>Fake ads</Text>
            <SegmentedControl
              label="Fake ads"
              size="sm"
              value={choices.ads}
              onChange={(value) => choose({ ads: value as AdPlan })}
            >
              {Object.entries(AD_PLANS).map(([value, { name }]) => (
                <SegmentedControlItem key={value} value={value} label={name} />
              ))}
            </SegmentedControl>
          </HStack>
          <Text color="secondary">Only on this computer. Visitors never see this bar.</Text>
        </HStack>
      </div>
    ),
    adSlot: (place) =>
      places.includes(place) ? <FakeAd place={place} label={AD_LABEL[language]} /> : null,
  })
}

/** A box the size of a real ad, plainly marked as standing in for one. */
function FakeAd({ place, label }: { place: AdPlace; label: string }) {
  const { shape, wide, narrow } = AD_SHAPES[place]

  return (
    <aside className={`fake-ad fake-ad--${shape}`} aria-label={label}>
      <Text size="sm" color="secondary">
        {label}
      </Text>
      <div className="fake-ad__box">
        <Text weight="semibold" color="secondary">
          Ad placeholder
        </Text>
        <Text color="secondary">
          <span className="fake-ad__wide">{wide}</span>
          <span className="fake-ad__narrow">{narrow}</span>
        </Text>
      </div>
    </aside>
  )
}
