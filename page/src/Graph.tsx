import { useTheme } from '@astryxdesign/core/theme'
import { buildVegaLiteConfig, VegaChart } from '@astryxdesign/vega'
import { useMemo } from 'react'
import type { Config } from 'vega-lite'
import { Handler } from 'vega-tooltip'
import type { GraphSpec } from './graphs'

/** One graph, drawn in the theme's colours and as wide as the space it is given. */
export function Graph({ spec, label }: { spec: GraphSpec; label: string }) {
  const { token, mode } = useTheme()
  const config = useMemo(() => themeConfig(token), [token])
  const tooltip = useMemo(() => new Handler({ theme: mode }).call, [mode])

  return (
    <VegaChart
      // Vega names the graph for screen readers after the spec's description.
      spec={{ ...spec, description: label }}
      compileOptions={{ config }}
      // SVG keeps the lines sharp at any zoom and gives every point a description.
      viewOptions={{ renderer: 'svg', tooltip }}
      style={{ width: '100%' }}
    />
  )
}

/**
 * Astryx's chart styling, adjusted for these graphs: axes carry titles, and
 * everything drawn takes its colour from the theme so it reads in dark mode.
 */
function themeConfig(token: (name: string) => string): Config {
  const astryx = buildVegaLiteConfig(token)
  // Astryx fills points with the background colour, which hides them on a line.
  const { fill: _hollow, ...point } = astryx.point ?? {}
  const quiet = token('--color-text-secondary')

  return {
    ...astryx,
    axis: {
      ...astryx.axis,
      titleColor: quiet,
      titleFont: token('--font-family-body'),
      titleFontSize: 12,
      titleFontWeight: 'normal',
      titlePadding: 12,
    },
    background: 'transparent',
    mark: { color: token('--color-data-categorical-blue') },
    point,
    rule: { color: quiet },
    boxplot: { rule: { color: quiet }, median: { color: token('--color-background-body') } },
  }
}
