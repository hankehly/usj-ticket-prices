/**
 * How the page is dressed: its theme, and anything tried out on top of it.
 *
 * A visitor always gets the plain look. The other looks exist only on the
 * owner's computer, chosen from the controls in preview/LocalPreview.tsx.
 */

import type { DefinedTheme, ThemeMode } from '@astryxdesign/core/theme'
import type { ReactNode } from 'react'

/** A spot on the page where an ad could go. */
export type AdPlace =
  'top' | 'after-graph-1' | 'after-graph-2' | 'after-graph-3' | 'bottom' | 'side' | 'anchor'

export interface Look {
  theme: DefinedTheme
  mode: ThemeMode
  /** Shown above the page. A visitor's page has none. */
  controls?: ReactNode
  /** What to draw at a place an ad could go. A visitor's page draws nothing. */
  adSlot?: (place: AdPlace) => ReactNode
}
