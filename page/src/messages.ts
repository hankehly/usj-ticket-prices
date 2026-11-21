/**
 * Every word the page shows, in English and Japanese.
 *
 * The vocabulary follows GLOSSARY.md. The words "sold out" are never used:
 * the data can't establish it. A date missing from the calendar is Not Listed,
 * and one marked not purchasable is Unavailable.
 */

import type { Config } from 'vega-lite'
import type { State } from './dataFile'
import type { Language } from './language'

/** The words and formats drawn inside the graphs. */
export interface GraphText {
  visitDate: string
  snapshotDate: string
  price: string
  state: string
  /** Only a date with a price is drawn as a point, so only these two need a name. */
  states: Record<Extract<State, 'available' | 'unavailable'>, string>
  dayOfWeek: string
  /** Monday first. */
  weekdays: readonly [string, string, string, string, string, string, string]
  leadTime: string
  averageChange: string
  visitDatesCounted: string
  /** How dates are written on an axis and in a tooltip, as d3 time formats. */
  axisDate: string
  fullDate: string
  /** Day and month names for the formats above. Left out for English, Vega's default. */
  timeLocale?: NonNullable<Config['locale']>['time']
}

export interface Messages {
  /** The BCP 47 tag for dates, numbers and the design system's own words. */
  locale: string
  title: string
  lead: string
  language: string
  latestSnapshot: string
  japanTime: string
  noSnapshot: string
  source: string
  sourceName: string
  notAffiliated: string
  loading: string
  loadFailed: string
  loadFailedHelp: string
  noData: string
  upcomingPrices: { title: string; about: string }
  priceByWeekday: { title: string; about: string }
  changeByLeadTime: { title: string; about: string; takesTwoMonths: string; emptyTitle: string }
  visitDateHistory: { title: string; about: string; pick: string }
  graphs: GraphText
}

const en: Messages = {
  locale: 'en',
  title: 'USJ Ticket Prices',
  lead: 'How the price of the 1 Day Studio Pass for an Adult changes over time, in yen.',
  language: 'Language',
  latestSnapshot: 'Latest Snapshot',
  japanTime: 'Japan time',
  noSnapshot: 'No Snapshot has been taken yet.',
  source: 'Source',
  sourceName: 'the official English web ticket store, usjticketing.com',
  notAffiliated:
    'This page is not affiliated with Universal Studios Japan or the operator of the ticket store.',
  loading: 'Loading the prices',
  loadFailed: 'The prices could not be loaded',
  loadFailedHelp: 'Please try again in a little while.',
  noData: 'No prices to show yet',
  upcomingPrices: {
    title: 'Upcoming prices',
    about:
      'The price for each Visit Date, the day the ticket is valid for, as of the latest Snapshot. A Snapshot is one daily reading of the store’s price calendar. A gap in the line is a date with no price to show. Nearly always that is a Not Listed date: one missing from the calendar, for a reason the store doesn’t give. Unavailable dates are in the calendar but marked as not purchasable.',
  },
  priceByWeekday: {
    title: 'Price by day of the week',
    about:
      'The spread of Final Prices for each day of the week. A Final Price is the last price seen for a Visit Date before it left the calendar; for a date still in the calendar it is the latest price. Each box covers the middle half of the prices, the line inside it is the median, and the whiskers reach the lowest and the highest.',
  },
  changeByLeadTime: {
    title: 'Change by Lead Time',
    about:
      'Lead Time is the number of days from a Snapshot to the Visit Date. The line shows how far the price was, on average, from the Opening Price: the price when the Visit Date first appeared in the calendar. If prices rise as the visit approaches, the line rises from left to right.',
    takesTwoMonths:
      'This graph starts empty and takes about two months to fill. A Visit Date has to be followed from the day it first appears in the calendar until the day before the visit.',
    emptyTitle: 'Nothing to show yet',
  },
  visitDateHistory: {
    title: 'History of one Visit Date',
    about:
      'The price of one Visit Date in each Snapshot. Pick any Visit Date ever observed, past ones included.',
    pick: 'Visit Date',
  },
  graphs: {
    visitDate: 'Visit Date',
    snapshotDate: 'Snapshot date',
    price: 'Price (yen)',
    state: 'State',
    states: {
      available: 'Available',
      unavailable: 'Unavailable',
    },
    dayOfWeek: 'Day of the week',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    leadTime: 'Lead Time (days from the Snapshot to the Visit Date)',
    averageChange: 'Average change from the Opening Price (yen)',
    visitDatesCounted: 'Visit Dates counted',
    axisDate: '%b %-d',
    fullDate: '%a, %b %-d, %Y',
  },
}

// Japanese has no shorter month names, so one list serves as both.
const JAPANESE_MONTHS: NonNullable<GraphText['timeLocale']>['months'] = [
  '1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月',
]

const ja: Messages = {
  locale: 'ja-JP',
  title: 'USJ チケット価格の記録',
  lead: '1デイ・スタジオ・パス(大人1名)の価格が、時間とともにどう変わるかを円で記録しています。',
  language: '言語',
  latestSnapshot: '最新のスナップショット',
  japanTime: '日本時間',
  noSnapshot: 'スナップショットはまだありません。',
  source: '出典',
  sourceName: '公式の英語版WEBチケットストア(usjticketing.com)',
  notAffiliated:
    'このページは非公式のものであり、ユニバーサル・スタジオ・ジャパンおよびチケットストアの運営者とは関係ありません。',
  loading: '価格を読み込んでいます',
  loadFailed: '価格を読み込めませんでした',
  loadFailedHelp: 'しばらくしてから、もう一度お試しください。',
  noData: '表示できる価格はまだありません',
  upcomingPrices: {
    title: '今後の価格',
    about:
      '最新のスナップショット時点での、来場日(チケットが有効な日)ごとの価格です。スナップショットとは、ストアの価格カレンダーを1日1回読み取った記録のことです。線が途切れている日は、表示できる価格がない日です。そのほとんどは「掲載なし」、つまり理由は示されていませんが、カレンダーに載っていなかった日です。「購入不可」は、カレンダーに載っているものの、購入できないと表示されていた日です。',
  },
  priceByWeekday: {
    title: '曜日ごとの価格',
    about:
      '曜日ごとの最終価格のばらつきです。最終価格とは、来場日がカレンダーから外れる前に最後に確認された価格のことで、まだカレンダーに載っている日は最新の価格です。箱は価格の中央の半分が収まる範囲、箱の中の線は中央値、上下に伸びる線は最安値と最高値を示します。',
  },
  changeByLeadTime: {
    title: 'リードタイムごとの価格の変化',
    about:
      'リードタイムとは、スナップショットの日から来場日までの日数です。線は、初回価格(来場日が初めてカレンダーに載ったときの価格)からの差の平均を示します。来場日が近づくにつれて価格が上がる場合、線は左から右へ上がっていきます。',
    takesTwoMonths:
      'このグラフは空の状態から始まり、埋まるまでに約2か月かかります。来場日が初めてカレンダーに載った日から来場日の前日まで、価格を追い続ける必要があるためです。',
    emptyTitle: '表示できるデータはまだありません',
  },
  visitDateHistory: {
    title: '来場日ごとの価格の履歴',
    about:
      '1つの来場日の価格を、スナップショットごとに示します。過去の日も含め、これまでに確認されたすべての来場日から選べます。',
    pick: '来場日',
  },
  graphs: {
    visitDate: '来場日',
    snapshotDate: 'スナップショットの日',
    price: '価格(円)',
    state: '状態',
    states: {
      available: '購入可',
      unavailable: '購入不可',
    },
    dayOfWeek: '曜日',
    weekdays: ['月', '火', '水', '木', '金', '土', '日'],
    leadTime: 'リードタイム(スナップショットの日から来場日までの日数)',
    averageChange: '初回価格からの差の平均(円)',
    visitDatesCounted: '集計した来場日の数',
    axisDate: '%-m/%-d',
    fullDate: '%Y年%-m月%-d日(%a)',
    timeLocale: {
      dateTime: '%x %a %X',
      date: '%Y/%m/%d',
      time: '%H:%M:%S',
      periods: ['午前', '午後'],
      days: ['日曜日', '月曜日', '火曜日', '水曜日', '木曜日', '金曜日', '土曜日'],
      shortDays: ['日', '月', '火', '水', '木', '金', '土'],
      months: JAPANESE_MONTHS,
      shortMonths: JAPANESE_MONTHS,
    },
  },
}

export const messages: Record<Language, Messages> = { en, ja }
