import { useTheme } from '@astryxdesign/core/theme'
import { buildVegaLiteConfig, VegaChart } from '@astryxdesign/vega'
import { useMemo } from 'react'
import type { Config } from 'vega-lite'
import { Handler } from 'vega-tooltip'
import type { GraphSpec } from './graphs'

// The size of the words on a graph, in pixels.
const TEXT_SIZE = 14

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
 * Astryx's chart styling, adjusted for these graphs: bigger text, and
 * everything drawn takes its colour from the theme so it reads in dark mode.
 * The named styles are the ones the graphs in graphs.ts ask for.
 */
function themeConfig(token: (name: string) => string): Config {
  const astryx = buildVegaLiteConfig(token)
  // Astryx fills points with the background colour, which hides them on a line.
  const { fill: _hollow, ...point } = astryx.point ?? {}
  const ink = token('--color-text-primary')
  const quiet = token('--color-text-secondary')
  // What the graphs sit on. A ring of it keeps a point clear of its line.
  const surface = token('--color-background-card')

  return {
    ...astryx,
    axis: {
      ...astryx.axis,
      labelFontSize: TEXT_SIZE,
      labelPadding: 8,
      titleColor: quiet,
      titleFont: token('--font-family-body'),
      titleFontSize: TEXT_SIZE,
      titleFontWeight: 'normal',
      titlePadding: 12,
    },
    legend: { ...astryx.legend, labelFontSize: TEXT_SIZE, symbolSize: 90 },
    background: 'transparent',
    mark: { color: token('--color-data-categorical-blue') },
    line: {
      ...astryx.line,
      strokeWidth: 2,
      strokeJoin: 'round',
      strokeCap: 'round',
    },
    point,
    style: {
      ...astryx.style,
      ringed: { filled: true, opacity: 1, stroke: surface, strokeWidth: 1.5 },
      'under-the-mouse': {
        filled: true,
        opacity: 1,
        size: 140,
        stroke: surface,
        strokeWidth: 2,
      },
      crosshair: { color: quiet, strokeWidth: 1 },
      column: { color: ink, fillOpacity: 0.06 },
      whisker: { color: quiet, strokeWidth: 1.5 },
      median: { color: ink },
      'no-change': { color: quiet, strokeWidth: 1, strokeDash: [4, 4] },
    },
  }
}
