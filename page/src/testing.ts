/** Draws a graph without a browser, so tests can look at what a visitor would see. */

import { parse, View } from 'vega'
import { compile } from 'vega-lite'
import type { DataFile } from './dataFile'
import type { GraphSpec } from './graphs'

export interface Drawn {
  view: View
  svg: string
  /** Anything Vega or Vega-Lite complained about while drawing. */
  warnings: string[]
}

export async function draw(spec: GraphSpec): Promise<Drawn> {
  const warnings: string[] = []
  const logger = {
    level: () => logger,
    error: (...args: unknown[]) => note(args),
    warn: (...args: unknown[]) => note(args),
    info: () => logger,
    debug: () => logger,
  }
  const note = (args: unknown[]) => {
    warnings.push(args.join(' '))
    return logger
  }

  // On the page a graph is as wide as the space it is given. There is no
  // page here, so it gets a fixed width.
  const sized = { ...spec, width: 600 } as GraphSpec
  const view = new View(parse(compile(sized, { logger }).spec), { renderer: 'none', logger })
  await view.runAsync()
  return { view, svg: await view.toSVG(), warnings }
}

/** A data file with nothing in it but what the test gives. */
export function dataFile(fields: Partial<DataFile> = {}): DataFile {
  return {
    latest_snapshot: null,
    upcoming_prices: [],
    final_prices: [],
    change_by_lead_time: [],
    histories: {},
    ...fields,
  }
}
