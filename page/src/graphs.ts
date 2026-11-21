/**
 * The four graphs, as Vega-Lite specs built from the data file.
 *
 * Dates in the data file are calendar days with no time of day. They are read
 * and drawn in UTC throughout, so a visitor in any time zone sees the same day.
 */

import type { TopLevelSpec } from 'vega-lite'
import type { DataFile, State } from './dataFile'
import type { GraphText } from './messages'

/** A Vega-Lite spec that names its schema, as the chart component requires. */
export type GraphSpec = TopLevelSpec & { $schema: string }

const SCHEMA = 'https://vega.github.io/schema/vega-lite/v6.json'
const HEIGHT = 280

// The shortest Lead Time the build charts.
const SHORTEST_LEAD_TIME = 1

// Up to this many days, a date axis gets exactly one tick a day.
const FEW_DAYS = 7

/** One day of a price line. A null price leaves a gap in the line. */
interface PriceRow {
  date: string
  price: number | null
  state: State
}

/** Graph 1: the price of each upcoming Visit Date in the latest Snapshot. */
export function upcomingPricesGraph(data: DataFile, text: GraphText): GraphSpec {
  const rows = data.upcoming_prices.map((entry) => ({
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

  return {
    $schema: SCHEMA,
    width: 'container',
    height: HEIGHT,
    data: { values: rows },
    // Whiskers reach the lowest and the highest price, so no price is left
    // out as an outlier.
    mark: { type: 'boxplot', extent: 'min-max' },
    encoding: {
      x: {
        field: 'weekday',
        type: 'ordinal',
        // Every day of the week, Monday first, even one with no price yet.
        scale: { domain: [...text.weekdays] },
        axis: { title: text.dayOfWeek, labelAngle: 0 },
      },
      y: {
        field: 'price',
        type: 'quantitative',
        scale: { zero: false },
        axis: { title: text.price, format: ',d' },
      },
    },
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
      figures.get(leadTime) ?? { lead_time: leadTime, average_change: null, visit_dates: 0 },
  )

  return {
    $schema: SCHEMA,
    width: 'container',
    height: HEIGHT,
    data: { values: rows },
    layer: [
      // No change from the Opening Price.
      { mark: { type: 'rule', strokeDash: [4, 4] }, encoding: { y: { datum: 0 } } },
      { mark: 'line' },
      {
        transform: [{ filter: 'isValid(datum.average_change)' }],
        mark: { type: 'point', filled: true, opacity: 1, size: 24 },
        encoding: {
          tooltip: [
            { field: 'lead_time', type: 'quantitative', title: text.leadTime },
            {
              field: 'average_change',
              type: 'quantitative',
              title: text.averageChange,
              format: '+,d',
            },
            { field: 'visit_dates', type: 'quantitative', title: text.visitDatesCounted },
          ],
        },
      },
    ],
    encoding: {
      x: {
        field: 'lead_time',
        type: 'quantitative',
        // The visit gets closer from left to right. The axis always runs down
        // to one day, so a graph that is still filling shows how far it has got.
        scale: { domain: [SHORTEST_LEAD_TIME, longest], reverse: true, nice: false },
        axis: { title: text.leadTime, format: 'd', tickMinStep: 1 },
      },
      y: {
        field: 'average_change',
        type: 'quantitative',
        axis: { title: text.averageChange, format: '+,d' },
      },
    },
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

/**
 * A line of prices over days. The line breaks wherever a day has no price:
 * a Not Listed date, and also the rarer date that is in the calendar with no
 * price for the Guest Type or no single SKU to take one from. Each day that
 * has a price gets a point, which tells an Unavailable date from the rest.
 */
function priceLine(rows: PriceRow[], dateTitle: string, text: GraphText): GraphSpec {
  const named = rows.map((row) => ({
    ...row,
    state: row.state === 'unavailable' ? text.states.unavailable : text.states.available,
  }))
  const stateScale = { domain: [text.states.available, text.states.unavailable] }
  // Over a few days Vega would otherwise put several ticks inside one day and
  // name the same date more than once.
  const fewDays = new Set(rows.map((row) => row.date)).size <= FEW_DAYS

  return {
    $schema: SCHEMA,
    width: 'container',
    height: HEIGHT,
    config: text.timeLocale ? { locale: { time: text.timeLocale } } : {},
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
      y: {
        field: 'price',
        type: 'quantitative',
        scale: { zero: false },
        axis: { title: text.price, format: ',d' },
      },
    },
    layer: [
      { mark: 'line' },
      {
        transform: [{ filter: 'isValid(datum.price)' }],
        mark: { type: 'point', filled: true, opacity: 1, size: 40 },
        encoding: {
          color: {
            field: 'state',
            type: 'nominal',
            scale: stateScale,
            legend: { orient: 'top', title: null },
          },
          shape: {
            field: 'state',
            type: 'nominal',
            scale: { ...stateScale, range: ['circle', 'diamond'] },
          },
          tooltip: [
            {
              field: 'date',
              type: 'temporal',
              timeUnit: 'utcyearmonthdate',
              title: dateTitle,
              format: text.fullDate,
            },
            { field: 'price', type: 'quantitative', title: text.price, format: ',d' },
            { field: 'state', type: 'nominal', title: text.state },
          ],
        },
      },
    ],
  }
}
