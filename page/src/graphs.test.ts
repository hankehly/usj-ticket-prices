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
  type UpcomingPrice,
  upcomingPrices,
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

/** What the popup says at each place the mouse can be nearest to, left to right. */
function popups(svg: string): string[] {
  const marks = svg.match(/<g class="mark-(rule|rect) role-mark[^>]*>.*?<\/g>/s)?.[0] ?? ''
  return (
    [...marks.matchAll(/aria-label="([^"]*)"/g)]
      // A screen reader is first told where along the axis the place is.
      .map((match) => match[1].replace(/^[^;]*; /, ''))
  )
}

/** How many points are drawn on the line. */
function points(svg: string): number {
  const marks = svg.match(/<g class="mark-symbol role-mark[^>]*>.*?<\/g>/s)?.[0] ?? ''
  return [...marks.matchAll(/<path /g)].length
}

/** The labels up the left axis, lowest first. */
function leftAxisLabels(svg: string): string[] {
  const axis = svg.match(/aria-label="Y-axis.*?role-axis-label[^>]*>(.*?)<\/g>/s)?.[1] ?? ''
  return [...axis.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((match) => match[1])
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

  const { svg, warnings } = await draw(upcomingPricesGraph(data.upcoming_prices, text))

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

  const { svg } = await draw(upcomingPricesGraph(data.upcoming_prices, text))

  expect(lineStretches(svg)).toEqual([3])
  expect(popups(svg)).toEqual([
    'Visit Date: Sun, Nov 15, 2026; Price: ¥11,900; State: Available',
    'Visit Date: Mon, Nov 16, 2026; Price: ¥10,400; State: Unavailable',
    'Visit Date: Tue, Nov 17, 2026; Price: ¥9,900; State: Available',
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

  const { svg } = await draw(upcomingPricesGraph(data.upcoming_prices, text))

  expect(lineStretches(svg)).toEqual([2, 1, 2])
  expect(points(svg)).toBe(5)
})

test('the popup on a date with no price says why the line has a gap there', async () => {
  const upcoming: UpcomingPrice[] = [
    { visit_date: '2026-11-15', state: 'available', price: 11900 },
    { visit_date: '2026-11-16', state: 'not_listed', price: null },
    { visit_date: '2026-11-17', state: 'sku_conflict', price: null },
  ]

  const { svg } = await draw(upcomingPricesGraph(upcoming, text))

  expect(popups(svg)).toEqual([
    'Visit Date: Sun, Nov 15, 2026; Price: ¥11,900; State: Available',
    'Visit Date: Mon, Nov 16, 2026; Price: No price; State: Not Listed',
    'Visit Date: Tue, Nov 17, 2026; Price: No price; State: No single price',
  ])
})

test('prices up the side of a graph are written in yen', async () => {
  const upcoming: UpcomingPrice[] = [
    { visit_date: '2026-11-15', state: 'available', price: 9000 },
    { visit_date: '2026-11-16', state: 'available', price: 10000 },
  ]

  const { svg } = await draw(upcomingPricesGraph(upcoming, text))

  expect(leftAxisLabels(svg).at(0)).toBe('¥9,000')
  expect(leftAxisLabels(svg).at(-1)).toBe('¥10,000')
})

const calendar: UpcomingPrice[] = [
  { visit_date: '2026-11-14', state: 'available', price: 11900 },
  { visit_date: '2026-11-15', state: 'available', price: 10400 },
  { visit_date: '2026-11-16', state: 'not_listed', price: null },
  { visit_date: '2026-11-17', state: 'available', price: 9900 },
]

test.each([
  {
    today: '2026-11-14',
    first: '2026-11-14',
    because: 'today counts as upcoming',
  },
  {
    today: '2026-11-15',
    first: '2026-11-15',
    because: 'the day before has passed',
  },
  {
    today: '2026-11-16',
    first: '2026-11-16',
    because: 'a Not Listed date is still a date',
  },
])('on $today upcoming prices start from $first: $because', ({ today, first }) => {
  const upcoming = upcomingPrices(dataFile({ upcoming_prices: calendar }), today)

  expect(upcoming.at(0)?.visit_date).toBe(first)
  expect(upcoming.at(-1)?.visit_date).toBe('2026-11-17')
})

test('when every date in the latest Snapshot has passed, upcoming prices show all of them', () => {
  const upcoming = upcomingPrices(dataFile({ upcoming_prices: calendar }), '2027-06-01')

  expect(upcoming).toEqual(calendar)
})

test('the graphs are worded in Japanese for a Japanese reader', async () => {
  const data = dataFile({
    upcoming_prices: [{ visit_date: '2026-11-15', state: 'unavailable', price: 11900 }],
  })

  const { svg, warnings } = await draw(
    upcomingPricesGraph(data.upcoming_prices, messages.ja.graphs),
  )

  expect(popups(svg)).toEqual(['来場日: 2026年11月15日(日); 価格: ¥11,900; 状態: 購入不可'])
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

test('the popup on a day of the week gives the five figures its box is drawn from', async () => {
  const data = dataFile({
    final_prices: [8400, 8900, 9400, 9900, 11900].map((price, week) => ({
      visit_date: `2026-11-${String(7 + week * 7).padStart(2, '0')}`,
      weekday: 6,
      price,
    })),
  })

  const { svg } = await draw(priceByWeekdayGraph(data, text))

  expect(popups(svg)).toEqual([
    'Day of the week: Sat; Highest: ¥11,900; Upper quartile: ¥9,900; Median: ¥9,400; Lower quartile: ¥8,900; Lowest: ¥8,400; Visit Dates counted: 5',
  ])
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
  expect(popups(svg)[2]).toBe(
    'Lead Time (days): 59; Average change from the Opening Price: +¥250; Visit Dates counted: 2',
  )
  expect(warnings).toEqual([])
})

test.each([
  { covers: 'nothing', lead_times: [], progress: 'empty' },
  {
    covers: '61 down to 40 days',
    lead_times: [61, 60, 40],
    progress: 'filling',
  },
  { covers: '3 and 2 days', lead_times: [3, 2], progress: 'filling' },
  // A Visit Date added to the calendar a few days ahead reaches one day early.
  {
    covers: '61, 60, 2 and 1 days',
    lead_times: [61, 60, 2, 1],
    progress: 'filling',
  },
  {
    covers: 'every day from 5 down to 1',
    lead_times: [5, 4, 3, 2, 1],
    progress: 'filled',
  },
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
  expect(popups(svg)).toHaveLength(4)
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
  expect(popups(svg)).toEqual([
    'Snapshot date: Sat, Nov 14, 2026; Price: ¥9,900; State: Available',
    'Snapshot date: Sun, Nov 15, 2026; Price: No price; State: Not Listed',
    'Snapshot date: Mon, Nov 16, 2026; Price: ¥10,400; State: Available',
    'Snapshot date: Tue, Nov 17, 2026; Price: ¥10,400; State: Available',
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
  {
    today: '2026-11-15',
    picked: '2026-11-20',
    because: 'it is the nearest one still to come',
  },
  {
    today: '2026-11-20',
    picked: '2026-11-20',
    because: 'today counts as upcoming',
  },
  {
    today: '2026-11-21',
    picked: '2026-12-01',
    because: 'the one before has passed',
  },
])('on $today the history opens on $picked: $because', ({ today, picked }) => {
  const data = dataFile({ histories: structuredClone(histories) })

  expect(nearestUpcomingVisitDate(data, today)).toBe(picked)
})

test('when every Visit Date has passed, the history opens on the nearest one after the latest Snapshot', () => {
  const data = dataFile({
    latest_snapshot: {
      date: '2026-11-17',
      taken_at: '2026-11-16T19:00:07+00:00',
    },
    histories: structuredClone(histories),
  })

  expect(nearestUpcomingVisitDate(data, '2027-06-01')).toBe('2026-11-20')
})

test('with no Visit Date observed there is nothing to open the history on', () => {
  expect(nearestUpcomingVisitDate(dataFile(), '2026-11-15')).toBeNull()
})
