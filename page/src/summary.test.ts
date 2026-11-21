import { expect, test } from 'vitest'
import type { UpcomingPrice } from './graphs'
import { summarise } from './summary'

const upcoming: UpcomingPrice[] = [
  { visit_date: '2026-11-21', state: 'available', price: 11900 },
  { visit_date: '2026-11-22', state: 'available', price: 8900 },
  { visit_date: '2026-11-23', state: 'not_listed', price: null },
  { visit_date: '2026-11-24', state: 'unavailable', price: 9900 },
  { visit_date: '2026-11-25', state: 'available', price: 8900 },
]

test('the lowest and highest upcoming prices come with every Visit Date that has them', () => {
  const summary = summarise(upcoming)

  expect(summary?.lowest).toEqual({
    price: 8900,
    visitDates: ['2026-11-22', '2026-11-25'],
  })
  expect(summary?.highest).toEqual({
    price: 11900,
    visitDates: ['2026-11-21'],
  })
})

test('the median counts only Visit Dates that have a price', () => {
  // 8,900, 8,900, 9,900 and 11,900: halfway between the middle two.
  expect(summarise(upcoming)).toMatchObject({ median: 9400, counted: 4 })
})

test('with no price on any upcoming Visit Date there are no figures to lead with', () => {
  expect(summarise([{ visit_date: '2026-11-23', state: 'not_listed', price: null }])).toBeNull()
  expect(summarise([])).toBeNull()
})
