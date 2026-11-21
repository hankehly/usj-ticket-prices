/**
 * The data file: everything the page shows, calculated ahead of time by the
 * build. Only the fields the page reads are described here. The repo's README
 * documents the whole file.
 */

/** What one Snapshot showed for a Visit Date. */
export type State = 'available' | 'unavailable' | 'not_listed' | 'sku_conflict'

export interface DataFile {
  /** Null until the first Snapshot is taken. `taken_at` is a UTC time. */
  latest_snapshot: { date: string; taken_at: string } | null
  upcoming_prices: { visit_date: string; state: State; price: number | null }[]
  /** `weekday` runs from 1 for Monday to 7 for Sunday. */
  final_prices: { visit_date: string; weekday: number; price: number }[]
  /** Longest Lead Time first. */
  change_by_lead_time: { lead_time: number; average_change: number; visit_dates: number }[]
  /** For every Visit Date ever observed, what each Snapshot showed, oldest first. */
  histories: Record<string, { snapshot_date: string; state: State; price: number | null }[]>
}

/** The data file while it loads, once it has, or if it never arrives. */
export type LoadState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; data: DataFile }

/** Reads the data file that sits next to the page. */
export async function loadDataFile(): Promise<DataFile> {
  const response = await fetch(new URL('data.json', document.baseURI))
  if (!response.ok) {
    throw new Error(`data.json answered ${response.status}`)
  }
  return response.json()
}
