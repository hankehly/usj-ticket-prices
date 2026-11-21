/** The three figures the page leads with, taken from the upcoming prices. */

import type { UpcomingPrice } from './graphs'

/** A price, and every upcoming Visit Date that has it, earliest first. */
export interface PricedDates {
  price: number
  visitDates: string[]
}

export interface PriceSummary {
  lowest: PricedDates
  median: number
  highest: PricedDates
  /** How many upcoming Visit Dates have a price. */
  counted: number
}

/** Null when no upcoming Visit Date has a price. */
export function summarise(upcoming: UpcomingPrice[]): PriceSummary | null {
  const priced = upcoming.flatMap((entry) =>
    entry.price === null ? [] : [{ price: entry.price, visitDate: entry.visit_date }],
  )
  if (priced.length === 0) {
    return null
  }
  const prices = priced.map((entry) => entry.price).sort((a, b) => a - b)
  const datesAt = (price: number): PricedDates => ({
    price,
    visitDates: priced.filter((entry) => entry.price === price).map((entry) => entry.visitDate),
  })
  // With an even number of prices, the median is halfway between the middle two.
  const middle = (prices.length - 1) / 2
  const median = (prices[Math.floor(middle)] + prices[Math.ceil(middle)]) / 2

  return {
    lowest: datesAt(prices[0]),
    median,
    highest: datesAt(prices[prices.length - 1]),
    counted: prices.length,
  }
}
