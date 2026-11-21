/**
 * The four graphs, as Vega-Lite specs built from the data file.
 *
 * Dates in the data file are calendar days with no time of day. They are read
 * and drawn in UTC throughout, so a visitor in any time zone sees the same day.
 *
 * Every graph shows a popup for whatever the mouse is nearest to. The colours
 * come from the theme, through the named styles in Graph.tsx.
 */

import type { Config, TopLevelSpec } from 'vega-lite'
import type { DataFile, State } from './dataFile'
import type { GraphText } from './messages'

/** A Vega-Lite spec that names its schema, as the chart component requires. */
export type GraphSpec = TopLevelSpec & { $schema: string }

type Layer = Extract<TopLevelSpec, { layer: unknown }>['layer'][number]

/** One line of a popup. */
interface PopupLine {
  field: string
  type: 'nominal' | 'quantitative' | 'temporal'
  title: string
  format?: string
  timeUnit?: 'utcyearmonthdate'
}

export type UpcomingPrice = DataFile['upcoming_prices'][number]

const SCHEMA = 'https://vega.github.io/schema/vega-lite/v6.json'
const HEIGHT = 320

// The shortest Lead Time the build charts.
const SHORTEST_LEAD_TIME = 1

// Graph 3 always shows at least this many yen above and below no change.
const SMALL_CHANGE = 100

// Up to this many days, a date axis gets exactly one tick a day.
const FEW_DAYS = 7

// Whatever the mouse is nearest to. Each graph has one.
const HOVER = 'hover'
// Drawn only there, and hidden everywhere else.
const UNDER_THE_MOUSE = {
  condition: { param: HOVER, empty: false, value: 1 },
  value: 0,
}

// Money on a graph, as d3 formats: ¥10,900 and +¥250.
const YEN = '$,d'
const YEN_CHANGE = '+$,d'

/** A price as the page writes it: ¥10,900. */
export function yen(price: number): string {
  return `¥${Math.round(price).toLocaleString('en-US')}`
}

/** Writes money on a graph in yen, and dates in the reader's language. */
function locale(text: GraphText): Config {
  return {
    locale: {
      number: {
        decimal: '.',
        thousands: ',',
        grouping: [3],
        currency: ['¥', ''],
      },
      ...(text.timeLocale && { time: text.timeLocale }),
    },
  }
}

/**
 * A thin upright line at whatever the mouse is nearest to, carrying the popup
 * for it. The mouse does not have to be on a point, so a popup shows anywhere
 * on the graph. `field` is what tells one position from the next.
 */
function crosshair(field: string, popup: PopupLine[]): Layer {
  return {
    mark: { type: 'rule', style: 'crosshair' },
    params: [
      {
        name: HOVER,
        select: {
          type: 'point',
          fields: [field],
          nearest: true,
          on: 'pointerover',
          clear: 'pointerout',
        },
      },
    ],
    encoding: { opacity: UNDER_THE_MOUSE, tooltip: popup },
  }
}

/**
 * The Visit Dates graph 1 draws: those on or after `today`.
 *
 * When none is left, as with the sample data or a data file that has stopped
 * being built, it is every date in the latest Snapshot instead.
 */
export function upcomingPrices(data: DataFile, today: string): UpcomingPrice[] {
  const fromToday = data.upcoming_prices.filter((entry) => entry.visit_date >= today)
  return fromToday.length > 0 ? fromToday : data.upcoming_prices
}

/** Graph 1: the price of each upcoming Visit Date in the latest Snapshot. */
export function upcomingPricesGraph(upcoming: UpcomingPrice[], text: GraphText): GraphSpec {
  const rows = upcoming.map((entry) => ({
    date: entry.visit_date,
    price: entry.price,
    state: entry.state,
  }))
  return priceLine(rows, text.visitDate, text)
}

/** Graph 2: the spread of Final Prices on each day of the week. */
export function priceByWeekdayGraph(data: DataFile, text: GraphText): GraphSpec {
  const rows = data.final_prices.map((entry) => ({
    weekday: text.weekdays[entry.weekday - 1],
    price: entry.price,
  }))
  const price = (field: string) => ({ field, type: 'quantitative' as const })

  return {
    $schema: SCHEMA,
    width: 'container',
    height: HEIGHT,
    config: locale(text),
    data: { values: rows },
    transform: [
      {
        aggregate: [
          { op: 'max', field: 'price', as: 'highest' },
          { op: 'q3', field: 'price', as: 'upper' },
          { op: 'median', field: 'price', as: 'median' },
          { op: 'q1', field: 'price', as: 'lower' },
          { op: 'min', field: 'price', as: 'lowest' },
          { op: 'count', as: 'counted' },
        ],
        groupby: ['weekday'],
      },
    ],
    encoding: {
      x: {
        field: 'weekday',
        type: 'ordinal',
        // Every day of the week, Monday first, even one with no price yet.
        scale: { domain: [...text.weekdays] },
        axis: { title: null, labelAngle: 0 },
      },
    },
    layer: [
      // The whole column of a day answers to the mouse, not only its box.
      {
        mark: { type: 'rect', style: 'column' },
        params: [
          {
            name: HOVER,
            select: {
              type: 'point',
              fields: ['weekday'],
              on: 'pointerover',
              clear: 'pointerout',
            },
          },
        ],
        encoding: {
          opacity: UNDER_THE_MOUSE,
          tooltip: [
            { field: 'weekday', type: 'nominal', title: text.dayOfWeek },
            { ...price('highest'), title: text.highest, format: YEN },
            { ...price('upper'), title: text.upperQuartile, format: YEN },
            { ...price('median'), title: text.median, format: YEN },
            { ...price('lower'), title: text.lowerQuartile, format: YEN },
            { ...price('lowest'), title: text.lowest, format: YEN },
            {
              field: 'counted',
              type: 'quantitative',
              title: text.visitDatesCounted,
            },
          ],
        },
      },
      // Whiskers reach the lowest and the highest price, so no price is left
      // out as an outlier.
      {
        mark: { type: 'rule', style: 'whisker', aria: false },
        encoding: {
          y: {
            ...price('lowest'),
            scale: { zero: false },
            axis: { title: null, format: YEN },
          },
          y2: { field: 'highest' },
        },
      },
      {
        mark: { type: 'bar', width: 24, cornerRadius: 4, aria: false },
        encoding: { y: price('lower'), y2: { field: 'upper' } },
      },
      // Wider than the box, so it still shows when every price is the same
      // and the box has no height.
      {
        mark: {
          type: 'tick',
          style: 'median',
          size: 36,
          thickness: 2,
          aria: false,
        },
        encoding: { y: price('median') },
      },
    ],
  }
}

/** How far graph 3 has filled. It starts empty and takes about two months. */
export type LeadTimeProgress = 'empty' | 'filling' | 'filled'

/**
 * Graph 3 is filled once it has a figure for every Lead Time from its longest
 * down to one day. Reaching one day is not enough on its own: a Visit Date
 * added to the calendar only a few days ahead gets there within days.
 */
export function leadTimeProgress(data: DataFile): LeadTimeProgress {
  const leadTimes = new Set(data.change_by_lead_time.map((entry) => entry.lead_time))
  if (leadTimes.size === 0) {
    return 'empty'
  }
  const everyLeadTime = leadTimesDownToShortest(Math.max(...leadTimes))
  return everyLeadTime.every((leadTime) => leadTimes.has(leadTime)) ? 'filled' : 'filling'
}

/** Every Lead Time from `longest` down to the shortest one charted. */
function leadTimesDownToShortest(longest: number): number[] {
  const leadTimes = []
  for (let leadTime = longest; leadTime >= SHORTEST_LEAD_TIME; leadTime--) {
    leadTimes.push(leadTime)
  }
  return leadTimes
}

/** Graph 3: the average difference from the Opening Price at each Lead Time. */
export function changeByLeadTimeGraph(data: DataFile, text: GraphText): GraphSpec {
  const figures = new Map(data.change_by_lead_time.map((entry) => [entry.lead_time, entry]))
  const longest = Math.max(SHORTEST_LEAD_TIME + 1, ...figures.keys())
  // A Lead Time with no figure yet gets an empty row, which leaves a gap in
  // the line where it would otherwise be drawn straight across.
  const rows = leadTimesDownToShortest(longest).map(
    (leadTime) =>
      figures.get(leadTime) ?? {
        lead_time: leadTime,
        average_change: null,
        visit_dates: 0,
      },
  )
  const hasFigure = { filter: 'isValid(datum.average_change)' }
  const changes = data.change_by_lead_time.map((entry) => entry.average_change)

  return {
    $schema: SCHEMA,
    width: 'container',
    height: HEIGHT,
    config: locale(text),
    data: { values: rows },
    encoding: {
      x: {
        field: 'lead_time',
        type: 'quantitative',
        // The visit gets closer from left to right. The axis always runs down
        // to one day, so a graph that is still filling shows how far it has got.
        scale: {
          domain: [SHORTEST_LEAD_TIME, longest],
          reverse: true,
          nice: false,
        },
        axis: { title: text.leadTime, format: 'd', tickMinStep: 1 },
      },
    },
    layer: [
      {
        transform: [hasFigure],
        ...crosshair('lead_time', [
          { field: 'lead_time', type: 'quantitative', title: text.leadTime },
          {
            field: 'average_change',
            type: 'quantitative',
            title: text.averageChange,
            format: YEN_CHANGE,
          },
          {
            field: 'visit_dates',
            type: 'quantitative',
            title: text.visitDatesCounted,
          },
        ]),
      },
      {
        encoding: {
          y: {
            field: 'average_change',
            type: 'quantitative',
            // Room either side of no change, so a graph where no price has
            // moved yet still has a scale to read.
            scale: {
              domainMin: Math.min(-SMALL_CHANGE, ...changes),
              domainMax: Math.max(SMALL_CHANGE, ...changes),
            },
            axis: {
              // Written level across the top, where it can be read without
              // turning the head.
              title: text.averageChange,
              titleAngle: 0,
              titleAnchor: 'end',
              titleAlign: 'left',
              titleBaseline: 'bottom',
              // From the left edge of the numbers, so it fits on a phone.
              titleX: -52,
              titleY: -12,
              format: YEN_CHANGE,
            },
          },
        },
        layer: [
          // No change from the Opening Price.
          {
            mark: { type: 'rule', style: 'no-change', aria: false },
            encoding: { y: { datum: 0 } },
          },
          { mark: { type: 'line', aria: false } },
          {
            transform: [hasFigure],
            mark: { type: 'point', style: 'under-the-mouse', aria: false },
            encoding: { opacity: UNDER_THE_MOUSE },
          },
        ],
      },
    ],
  }
}

/** Graph 4: the price of one Visit Date in each Snapshot whose calendar reached it. */
export function visitDateHistoryGraph(
  data: DataFile,
  visitDate: string,
  text: GraphText,
): GraphSpec {
  const rows = (data.histories[visitDate] ?? []).map((sighting) => ({
    date: sighting.snapshot_date,
    price: sighting.price,
    state: sighting.state,
  }))
  return priceLine(rows, text.snapshotDate, text)
}

/** Every Visit Date ever observed, earliest first. */
export function observedVisitDates(data: DataFile): string[] {
  return Object.keys(data.histories).sort()
}

/**
 * The Visit Date graph 4 opens on: the nearest one on or after `today`.
 *
 * When every Visit Date has passed, as with the sample data or a data file
 * that has stopped being built, it is the nearest one on or after the latest
 * Snapshot, and failing that the last one observed.
 */
export function nearestUpcomingVisitDate(data: DataFile, today: string): string | null {
  const visitDates = observedVisitDates(data)
  const onOrAfter = (day: string | undefined) =>
    day === undefined ? undefined : visitDates.find((visitDate) => visitDate >= day)

  return onOrAfter(today) ?? onOrAfter(data.latest_snapshot?.date) ?? visitDates.at(-1) ?? null
}

/** One day of a price line. A null price leaves a gap in the line. */
interface PriceRow {
  date: string
  price: number | null
  state: State
}

/**
 * A line of prices over days. The line breaks wherever a day has no price:
 * a Not Listed date, and also the rarer date that is in the calendar with no
 * price for the Guest Type or no single SKU to take one from. Each day that
 * has a price gets a point, which tells an Unavailable date from the rest.
 * The popup covers every day, so a gap says why it is one.
 */
function priceLine(rows: PriceRow[], dateTitle: string, text: GraphText): GraphSpec {
  const named = rows.map((row) => ({
    ...row,
    state: text.states[row.state],
    shown: row.price === null ? text.noPrice : yen(row.price),
  }))
  const hasPrice = { filter: 'isValid(datum.price)' }
  const anyUnavailable = rows.some((row) => row.price !== null && row.state === 'unavailable')
  // Over a few days Vega would otherwise put several ticks inside one day and
  // name the same date more than once.
  const fewDays = new Set(rows.map((row) => row.date)).size <= FEW_DAYS

  const stateScale = {
    domain: [text.states.available, text.states.unavailable],
  }
  // One kind of point needs no key.
  const legend = anyUnavailable ? { orient: 'top' as const, title: null } : null
  const byState = {
    color: {
      field: 'state',
      type: 'nominal' as const,
      scale: stateScale,
      legend,
    },
    shape: {
      field: 'state',
      type: 'nominal' as const,
      scale: { ...stateScale, range: ['circle', 'diamond'] },
      legend,
    },
  }
  // Points shrink on a narrow screen, where they would otherwise run together.
  const pointSize = {
    expr: `clamp(pow(width / ${Math.max(rows.length, 1)} * 0.6, 2), 9, 72)`,
  }

  return {
    $schema: SCHEMA,
    width: 'container',
    height: HEIGHT,
    config: locale(text),
    data: { values: named },
    encoding: {
      x: {
        field: 'date',
        type: 'temporal',
        timeUnit: 'utcyearmonthdate',
        axis: {
          title: dateTitle,
          format: text.axisDate,
          ...(fewDays && { tickCount: { interval: 'day', step: 1 } }),
        },
      },
    },
    layer: [
      crosshair('date', [
        {
          field: 'date',
          type: 'temporal',
          timeUnit: 'utcyearmonthdate',
          title: dateTitle,
          format: text.fullDate,
        },
        { field: 'shown', type: 'nominal', title: text.price },
        { field: 'state', type: 'nominal', title: text.state },
      ]),
      {
        encoding: {
          y: {
            field: 'price',
            type: 'quantitative',
            scale: { zero: false },
            axis: { title: null, format: YEN },
          },
        },
        layer: [
          { mark: { type: 'line', aria: false } },
          {
            transform: [hasPrice],
            mark: {
              type: 'point',
              style: 'ringed',
              size: pointSize,
              aria: false,
            },
            encoding: byState,
          },
          {
            transform: [hasPrice],
            mark: { type: 'point', style: 'under-the-mouse', aria: false },
            encoding: { ...byState, opacity: UNDER_THE_MOUSE },
          },
        ],
      },
    ],
  }
}
