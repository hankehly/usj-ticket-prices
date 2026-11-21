// Run west of UTC, where a date read carelessly lands on the day before.
process.env.TZ = 'America/Los_Angeles'

import { expect, test } from 'vitest'
import type { DataFile } from './dataFile'
import {
  changeByLeadTimeGraph,
  leadTimeProgress,
  nearestUpcomingVisitDate,
  observedVisitDates,
  priceByWeekdayGraph,
  upcomingPricesGraph,
  visitDateHistoryGraph,
} from './graphs'
import { messages } from './messages'
import { dataFile, draw } from './testing'

const text = messages.en.graphs

/** The stretches of line drawn, each as the number of points it joins. */
function lineStretches(svg: string): number[] {
  const line = svg.match(/<g class="mark-line[^>]*>.*?<\/g>/s)?.[0] ?? ''
  const path = line.match(/ d="([^"]*)"/)?.[1] ?? ''
  return path
    .split('M')
    .filter((stretch) => stretch !== '')
    .map((stretch) => stretch.split('L').length)
}

/** What each point on the graph tells a visitor who hovers over it. */
function points(svg: string): string[] {
  const marks = svg.match(/<g class="mark-symbol role-mark[^>]*>.*?<\/g>/s)?.[0] ?? ''
  return [...marks.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1])
}

/** The labels along the bottom axis, left to right. */
function bottomAxisLabels(svg: string): string[] {
  const axis = svg.match(/aria-label="X-axis.*?role-axis-label[^>]*>(.*?)<\/g>/s)?.[1] ?? ''
  return [...axis.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((match) => match[1])
}

test('upcoming prices are one line, with a gap at each Not Listed date', async () => {
  const data = dataFile({
    upcoming_prices: [
      { visit_date: '2026-11-15', state: 'available', price: 11900 },
      { visit_date: '2026-11-16', state: 'available', price: 10400 },
      { visit_date: '2026-11-17', state: 'not_listed', price: null },
      { visit_date: '2026-11-18', state: 'available', price: 9900 },
      { visit_date: '2026-11-19', state: 'available', price: 9900 },
      { visit_date: '2026-11-20', state: 'available', price: 10400 },
    ],
  })

  const { svg, warnings } = await draw(upcomingPricesGraph(data, text))

  expect(lineStretches(svg)).toEqual([2, 3])
  expect(warnings).toEqual([])
})

test('an Unavailable date stays on the line and is marked as Unavailable', async () => {
  const data = dataFile({
    upcoming_prices: [
      { visit_date: '2026-11-15', state: 'available', price: 11900 },
      { visit_date: '2026-11-16', state: 'unavailable', price: 10400 },
      { visit_date: '2026-11-17', state: 'available', price: 9900 },
    ],
  })

  const { svg } = await draw(upcomingPricesGraph(data, text))

  expect(lineStretches(svg)).toEqual([3])
  expect(points(svg)).toEqual([
    expect.stringContaining('Visit Date: Sun, Nov 15, 2026; Price (yen): 11,900; State: Available'),
    expect.stringContaining('Visit Date: Mon, Nov 16, 2026; Price (yen): 10,400; State: Unavailable'),
    expect.stringContaining('Visit Date: Tue, Nov 17, 2026; Price (yen): 9,900; State: Available'),
  ])
})

test('a date with no price leaves a gap and no point, whatever its state', async () => {
  const data = dataFile({
    upcoming_prices: [
      { visit_date: '2026-11-15', state: 'available', price: 11900 },
      { visit_date: '2026-11-16', state: 'available', price: 10400 },
      { visit_date: '2026-11-17', state: 'unavailable', price: null },
      { visit_date: '2026-11-18', state: 'available', price: 9900 },
      { visit_date: '2026-11-19', state: 'sku_conflict', price: null },
      { visit_date: '2026-11-20', state: 'available', price: 9900 },
      { visit_date: '2026-11-21', state: 'available', price: 9900 },
    ],
  })

  const { svg } = await draw(upcomingPricesGraph(data, text))

  expect(lineStretches(svg)).toEqual([2, 1, 2])
  expect(points(svg)).toHaveLength(5)
  expect(points(svg).join()).not.toContain('Unavailable')
})

test('the graphs are worded in Japanese for a Japanese reader', async () => {
  const data = dataFile({
    upcoming_prices: [{ visit_date: '2026-11-15', state: 'unavailable', price: 11900 }],
  })

  const { svg, warnings } = await draw(upcomingPricesGraph(data, messages.ja.graphs))

  expect(points(svg)).toEqual([
    expect.stringContaining('来場日: 2026年11月15日(日); 価格(円): 11,900; 状態: 購入不可'),
  ])
  expect(warnings).toEqual([])
})

test('price by day of the week runs from Monday to Sunday, whatever days have prices', async () => {
  const data = dataFile({
    final_prices: [
      { visit_date: '2026-11-21', weekday: 6, price: 11900 },
      { visit_date: '2026-11-16', weekday: 1, price: 9900 },
      { visit_date: '2026-11-28', weekday: 6, price: 10900 },
    ],
  })

  const { svg, warnings } = await draw(priceByWeekdayGraph(data, text))

  expect(bottomAxisLabels(svg)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'])
  expect(warnings).toEqual([])
})

test('change by Lead Time runs from the longest Lead Time on the left to one day on the right', async () => {
  const data = dataFile({
    change_by_lead_time: [
      { lead_time: 61, average_change: 0, visit_dates: 3 },
      { lead_time: 60, average_change: 100, visit_dates: 3 },
      { lead_time: 59, average_change: 250, visit_dates: 2 },
    ],
  })

  const { view, svg, warnings } = await draw(changeByLeadTimeGraph(data, text))

  const x = view.scale('x')
  expect(x(61)).toBe(0)
  expect(x(1)).toBe(view.width())
  expect(points(svg)[2]).toContain(
    'Lead Time (days from the Snapshot to the Visit Date): 59; Average change from the Opening Price (yen): +250; Visit Dates counted: 2',
  )
  expect(warnings).toEqual([])
})

test.each([
  { covers: 'nothing', lead_times: [], progress: 'empty' },
  { covers: '61 down to 40 days', lead_times: [61, 60, 40], progress: 'filling' },
  { covers: '3 and 2 days', lead_times: [3, 2], progress: 'filling' },
  // A Visit Date added to the calendar a few days ahead reaches one day early.
  { covers: '61, 60, 2 and 1 days', lead_times: [61, 60, 2, 1], progress: 'filling' },
  { covers: 'every day from 5 down to 1', lead_times: [5, 4, 3, 2, 1], progress: 'filled' },
])('change by Lead Time that covers $covers is $progress', ({ lead_times, progress }) => {
  const data = dataFile({
    change_by_lead_time: lead_times.map((lead_time) => ({
      lead_time,
      average_change: 0,
      visit_dates: 1,
    })),
  })

  expect(leadTimeProgress(data)).toBe(progress)
})

test('change by Lead Time leaves a gap over Lead Times it has no figure for', async () => {
  const data = dataFile({
    change_by_lead_time: [
      { lead_time: 6, average_change: 0, visit_dates: 2 },
      { lead_time: 5, average_change: 100, visit_dates: 2 },
      { lead_time: 2, average_change: 300, visit_dates: 1 },
      { lead_time: 1, average_change: 300, visit_dates: 1 },
    ],
  })

  const { svg, warnings } = await draw(changeByLeadTimeGraph(data, text))

  expect(lineStretches(svg)).toEqual([2, 2])
  expect(points(svg)).toHaveLength(4)
  expect(warnings).toEqual([])
})

const histories: DataFile['histories'] = {
  '2026-11-20': [
    { snapshot_date: '2026-11-14', state: 'available', price: 9900 },
    { snapshot_date: '2026-11-15', state: 'not_listed', price: null },
    { snapshot_date: '2026-11-16', state: 'available', price: 10400 },
    { snapshot_date: '2026-11-17', state: 'available', price: 10400 },
  ],
  '2026-11-10': [{ snapshot_date: '2026-11-09', state: 'available', price: 8400 }],
  '2026-12-01': [{ snapshot_date: '2026-11-17', state: 'available', price: 8900 }],
}

test('the history of a Visit Date shows its price in each Snapshot, with a gap where it was Not Listed', async () => {
  const data = dataFile({ histories: structuredClone(histories) })

  const { svg, warnings } = await draw(visitDateHistoryGraph(data, '2026-11-20', text))

  expect(lineStretches(svg)).toEqual([1, 2])
  expect(points(svg)).toEqual([
    expect.stringContaining('Snapshot date: Sat, Nov 14, 2026; Price (yen): 9,900'),
    expect.stringContaining('Snapshot date: Mon, Nov 16, 2026; Price (yen): 10,400'),
    expect.stringContaining('Snapshot date: Tue, Nov 17, 2026; Price (yen): 10,400'),
  ])
  expect(warnings).toEqual([])
})

test('the history of a Visit Date seen in only two Snapshots names each Snapshot date once', async () => {
  const data = dataFile({
    histories: {
      '2027-01-21': [
        { snapshot_date: '2026-11-20', state: 'available', price: 9900 },
        { snapshot_date: '2026-11-21', state: 'available', price: 9900 },
      ],
    },
  })

  const { svg } = await draw(visitDateHistoryGraph(data, '2027-01-21', text))

  expect(bottomAxisLabels(svg)).toEqual(['Nov 20', 'Nov 21'])
})

test('every Visit Date ever observed can be picked, past ones included, earliest first', () => {
  const data = dataFile({ histories: structuredClone(histories) })

  expect(observedVisitDates(data)).toEqual(['2026-11-10', '2026-11-20', '2026-12-01'])
})

test.each([
  { today: '2026-11-15', picked: '2026-11-20', because: 'it is the nearest one still to come' },
  { today: '2026-11-20', picked: '2026-11-20', because: 'today counts as upcoming' },
  { today: '2026-11-21', picked: '2026-12-01', because: 'the one before has passed' },
])('on $today the history opens on $picked: $because', ({ today, picked }) => {
  const data = dataFile({ histories: structuredClone(histories) })

  expect(nearestUpcomingVisitDate(data, today)).toBe(picked)
})

test('when every Visit Date has passed, the history opens on the nearest one after the latest Snapshot', () => {
  const data = dataFile({
    latest_snapshot: { date: '2026-11-17', taken_at: '2026-11-16T19:00:07+00:00' },
    histories: structuredClone(histories),
  })

  expect(nearestUpcomingVisitDate(data, '2027-06-01')).toBe('2026-11-20')
})

test('with no Visit Date observed there is nothing to open the history on', () => {
  expect(nearestUpcomingVisitDate(dataFile(), '2026-11-15')).toBeNull()
})
