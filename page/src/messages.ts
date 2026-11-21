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
  /** What a popup says in place of a price, on a date that has none. */
  noPrice: string
  state: string
  states: Record<State, string>
  dayOfWeek: string
  /** Monday first. */
  weekdays: readonly [string, string, string, string, string, string, string]
  /** The five figures a box is drawn from, highest first. */
  highest: string
  upperQuartile: string
  median: string
  lowerQuartile: string
  lowest: string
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
  /** `{link}` stands for the link to the store. */
  sourceName: string
  notAffiliated: string
  loading: string
  loadFailed: string
  loadFailedHelp: string
  noData: string
  /** The three figures above the graphs. `{count}` stands for a number. */
  atAGlance: {
    lowest: string
    median: string
    highest: string
    moreDates: string
    acrossDates: string
  }
  /** Opens the longer explanation under a graph. */
  howToRead: string
  upcomingPrices: AboutGraph
  priceByWeekday: AboutGraph
  changeByLeadTime: AboutGraph & { takesTwoMonths: string; emptyTitle: string }
  visitDateHistory: AboutGraph & { pick: string }
  graphs: GraphText
}

/** What is written around one graph. */
interface AboutGraph {
  title: string
  /** One sentence, always shown. */
  summary: string
  /** The longer explanation, a paragraph each, shown when asked for. */
  details: string[]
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
  sourceName: 'the official English web ticket store, {link}',
  notAffiliated:
    'This page is not affiliated with Universal Studios Japan or the operator of the ticket store.',
  loading: 'Loading the prices',
  loadFailed: 'The prices could not be loaded',
  loadFailedHelp: 'Please try again in a little while.',
  noData: 'No prices to show yet',
  atAGlance: {
    lowest: 'Lowest upcoming price',
    median: 'Median upcoming price',
    highest: 'Highest upcoming price',
    moreDates: 'and {count} more',
    acrossDates: 'across {count} Visit Dates',
  },
  howToRead: 'How to read this graph',
  upcomingPrices: {
    title: 'Upcoming prices',
    summary: 'The price for each upcoming Visit Date, as of the latest Snapshot.',
    details: [
      'A Visit Date is the day the ticket is valid for. A Snapshot is one daily reading of the store’s price calendar.',
      'A gap in the line is a date with no price to show. Nearly always that is a Not Listed date: one missing from the calendar, for a reason the store doesn’t give.',
      'Unavailable dates are in the calendar but marked as not purchasable.',
    ],
  },
  priceByWeekday: {
    title: 'Price by day of the week',
    summary: 'How far apart Final Prices are on each day of the week.',
    details: [
      'A Final Price is the last price seen for a Visit Date before it left the calendar. For a date still in the calendar it is the latest price.',
      'Each box covers the middle half of the prices. The line across it is the median, and the thin line runs from the lowest price to the highest.',
    ],
  },
  changeByLeadTime: {
    title: 'Change by Lead Time',
    summary: 'How far the price was from the Opening Price, on average, as the visit got closer.',
    details: [
      'Lead Time is the number of days from a Snapshot to the Visit Date. The Opening Price is the price when the Visit Date first appeared in the calendar.',
      'If prices rise as the visit approaches, the line rises from left to right.',
    ],
    takesTwoMonths:
      'This graph starts empty and takes about two months to fill. A Visit Date has to be followed from the day it first appears in the calendar until the day before the visit.',
    emptyTitle: 'Nothing to show yet',
  },
  visitDateHistory: {
    title: 'History of one Visit Date',
    summary: 'The price of one Visit Date in each Snapshot.',
    details: [
      'Any Visit Date ever observed can be picked, past ones included.',
      'A gap in the line is a Snapshot with no price for the Visit Date. Nearly always the date was Not Listed in that Snapshot.',
    ],
    pick: 'Visit Date',
  },
  graphs: {
    visitDate: 'Visit Date',
    snapshotDate: 'Snapshot date',
    price: 'Price',
    noPrice: 'No price',
    state: 'State',
    states: {
      available: 'Available',
      unavailable: 'Unavailable',
      not_listed: 'Not Listed',
      sku_conflict: 'No single price',
    },
    dayOfWeek: 'Day of the week',
    weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    highest: 'Highest',
    upperQuartile: 'Upper quartile',
    median: 'Median',
    lowerQuartile: 'Lower quartile',
    lowest: 'Lowest',
    leadTime: 'Lead Time (days)',
    averageChange: 'Average change from the Opening Price',
    visitDatesCounted: 'Visit Dates counted',
    axisDate: '%b %-d',
    fullDate: '%a, %b %-d, %Y',
  },
}

// Japanese has no shorter month names, so one list serves as both.
const JAPANESE_MONTHS: NonNullable<GraphText['timeLocale']>['months'] = [
  '1月',
  '2月',
  '3月',
  '4月',
  '5月',
  '6月',
  '7月',
  '8月',
  '9月',
  '10月',
  '11月',
  '12月',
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
  sourceName: '公式の英語版WEBチケットストア({link})',
  notAffiliated:
    'このページは非公式のものであり、ユニバーサル・スタジオ・ジャパンおよびチケットストアの運営者とは関係ありません。',
  loading: '価格を読み込んでいます',
  loadFailed: '価格を読み込めませんでした',
  loadFailedHelp: 'しばらくしてから、もう一度お試しください。',
  noData: '表示できる価格はまだありません',
  atAGlance: {
    lowest: '今後の最安値',
    median: '今後の中央値',
    highest: '今後の最高値',
    moreDates: 'ほか{count}日',
    acrossDates: '来場日{count}日分',
  },
  howToRead: 'このグラフの見方',
  upcomingPrices: {
    title: '今後の価格',
    summary: '最新のスナップショット時点での、今後の来場日ごとの価格です。',
    details: [
      '来場日とは、チケットが有効な日のことです。スナップショットとは、ストアの価格カレンダーを1日1回読み取った記録のことです。',
      '線が途切れている日は、表示できる価格がない日です。そのほとんどは「掲載なし」、つまり理由は示されていませんが、カレンダーに載っていなかった日です。',
      '「購入不可」は、カレンダーに載っているものの、購入できないと表示されていた日です。',
    ],
  },
  priceByWeekday: {
    title: '曜日ごとの価格',
    summary: '曜日ごとに、最終価格にどれだけ幅があるかを示します。',
    details: [
      '最終価格とは、来場日がカレンダーから外れる前に最後に確認された価格のことです。まだカレンダーに載っている日は、最新の価格です。',
      '箱は価格の中央の半分が収まる範囲、箱を横切る線は中央値です。細い線は最安値から最高値までを結びます。',
    ],
  },
  changeByLeadTime: {
    title: 'リードタイムごとの価格の変化',
    summary: '来場日が近づくにつれて、価格が初回価格から平均でどれだけ離れていたかを示します。',
    details: [
      'リードタイムとは、スナップショットの日から来場日までの日数です。初回価格とは、来場日が初めてカレンダーに載ったときの価格です。',
      '来場日が近づくにつれて価格が上がる場合、線は左から右へ上がっていきます。',
    ],
    takesTwoMonths:
      'このグラフは空の状態から始まり、埋まるまでに約2か月かかります。来場日が初めてカレンダーに載った日から来場日の前日まで、価格を追い続ける必要があるためです。',
    emptyTitle: '表示できるデータはまだありません',
  },
  visitDateHistory: {
    title: '来場日ごとの価格の履歴',
    summary: '1つの来場日の価格を、スナップショットごとに示します。',
    details: [
      '過去の日も含め、これまでに確認されたすべての来場日から選べます。',
      '線が途切れている日は、その来場日の価格がなかったスナップショットです。そのほとんどは、そのスナップショットで「掲載なし」だった日です。',
    ],
    pick: '来場日',
  },
  graphs: {
    visitDate: '来場日',
    snapshotDate: 'スナップショットの日',
    price: '価格',
    noPrice: '価格なし',
    state: '状態',
    states: {
      available: '購入可',
      unavailable: '購入不可',
      not_listed: '掲載なし',
      sku_conflict: '価格を特定できず',
    },
    dayOfWeek: '曜日',
    weekdays: ['月', '火', '水', '木', '金', '土', '日'],
    highest: '最高値',
    upperQuartile: '上位4分の1の境目',
    median: '中央値',
    lowerQuartile: '下位4分の1の境目',
    lowest: '最安値',
    leadTime: 'リードタイム(日数)',
    averageChange: '初回価格からの差の平均',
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
