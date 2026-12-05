import type { ISODateString } from '@astryxdesign/core/Calendar'
import { Card } from '@astryxdesign/core/Card'
import { Collapsible } from '@astryxdesign/core/Collapsible'
import { DateInput } from '@astryxdesign/core/DateInput'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Grid } from '@astryxdesign/core/Grid'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Link } from '@astryxdesign/core/Link'
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl'
import { Spinner } from '@astryxdesign/core/Spinner'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { type ReactNode, useState } from 'react'
import type { DataFile, LoadState } from './dataFile'
import { Graph } from './Graph'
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
  yen,
} from './graphs'
import { LANGUAGES, type Language } from './language'
import type { Look } from './look'
import type { Messages } from './messages'
import { type PricedDates, summarise } from './summary'

const SOURCE_ADDRESS = 'https://www.usjticketing.com/'
const SOURCE_NAME = 'usjticketing.com'

/** What each language calls itself, whichever language the page is in. */
const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  ja: '日本語',
}

interface PageProps {
  text: Messages
  language: Language
  onLanguageChange: (language: Language) => void
  load: LoadState
  /** What to draw where an ad could go. Left out, as for a visitor, nothing is drawn. */
  adSlot?: Look['adSlot']
}

export function Page({ text, language, onLanguageChange, load, adSlot }: PageProps) {
  const [beforeLink, afterLink] = text.sourceName.split('{link}')

  return (
    // The page's own background, so the cards stand out from it.
    <div style={{ minHeight: '100vh', background: 'var(--color-background-body)' }}>
      <HStack justify="center" align="start" gap={4}>
        <VStack
          as="main"
          gap={6}
          padding={4}
          maxWidth={1040}
          // Takes the room there is, and gives some up to anything beside it.
          style={{ flex: '1 1 0', minWidth: 0, paddingBlock: 'var(--spacing-8)' }}
        >
          <VStack as="header" gap={4}>
            <HStack justify="between" align="center" wrap="wrap" gap={3}>
              <Text as="h1" type="display-2" weight="bold">
                {text.title}
              </Text>
              <SegmentedControl
                label={text.language}
                value={language}
                onChange={(value) => onLanguageChange(value as Language)}
              >
                {LANGUAGES.map((each) => (
                  <SegmentedControlItem key={each} value={each} label={LANGUAGE_NAMES[each]} />
                ))}
              </SegmentedControl>
            </HStack>
            <Text size="xl" color="secondary">
              {text.lead}
            </Text>
            <VStack gap={1}>
              <Text size="lg">
                <Text size="lg" weight="semibold">
                  {text.latestSnapshot}:
                </Text>{' '}
                {latestSnapshot(load, text)}
              </Text>
              <Text size="lg">
                <Text size="lg" weight="semibold">
                  {text.source}:
                </Text>{' '}
                {beforeLink}
                <Link href={SOURCE_ADDRESS} size="lg" isExternalLink>
                  {SOURCE_NAME}
                </Link>
                {afterLink}
              </Text>
              <Text size="lg" color="secondary">
                {text.notAffiliated}
              </Text>
            </VStack>
          </VStack>

          {load.status === 'loading' && <Spinner size="lg" label={text.loading} />}
          {load.status === 'failed' && (
            <EmptyState
              title={text.loadFailed}
              description={text.loadFailedHelp}
              headingLevel={2}
            />
          )}
          {adSlot?.('top')}
          {load.status === 'ready' && <Graphs data={load.data} text={text} adSlot={adSlot} />}
          {adSlot?.('bottom')}
        </VStack>
        {adSlot?.('side')}
      </HStack>
      {adSlot?.('anchor')}
    </div>
  )
}

/** When the latest Snapshot was taken, in Japan time whatever the visitor's own. */
function latestSnapshot(load: LoadState, text: Messages): string {
  if (load.status !== 'ready') {
    return load.status === 'loading' ? '…' : '—'
  }
  const snapshot = load.data.latest_snapshot
  if (snapshot === null) {
    return text.noSnapshot
  }
  const takenAt = new Intl.DateTimeFormat(text.locale, {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Asia/Tokyo',
  }).format(new Date(snapshot.taken_at))
  return `${takenAt} (${text.japanTime})`
}

function Graphs({
  data,
  text,
  adSlot,
}: { data: DataFile; text: Messages } & Pick<PageProps, 'adSlot'>) {
  const upcoming = upcomingPrices(data, todayInJapan())
  const progress = leadTimeProgress(data)

  return (
    <>
      <AtAGlance upcoming={upcoming} text={text} />

      <GraphCard about={text.upcomingPrices} howToRead={text.howToRead}>
        {upcoming.length > 0 ? (
          <Graph
            spec={upcomingPricesGraph(upcoming, text.graphs)}
            label={text.upcomingPrices.title}
          />
        ) : (
          <EmptyState title={text.noData} isCompact />
        )}
      </GraphCard>
      {adSlot?.('after-graph-1')}

      <GraphCard about={text.priceByWeekday} howToRead={text.howToRead}>
        {data.final_prices.length > 0 ? (
          <Graph spec={priceByWeekdayGraph(data, text.graphs)} label={text.priceByWeekday.title} />
        ) : (
          <EmptyState title={text.noData} isCompact />
        )}
      </GraphCard>
      {adSlot?.('after-graph-2')}

      <GraphCard about={text.changeByLeadTime} howToRead={text.howToRead}>
        {progress === 'empty' ? (
          <EmptyState
            title={text.changeByLeadTime.emptyTitle}
            description={text.changeByLeadTime.takesTwoMonths}
            isCompact
          />
        ) : (
          <>
            {progress === 'filling' && (
              <Card variant="blue" padding={3}>
                <Text size="lg">{text.changeByLeadTime.takesTwoMonths}</Text>
              </Card>
            )}
            <Graph
              spec={changeByLeadTimeGraph(data, text.graphs)}
              label={text.changeByLeadTime.title}
            />
          </>
        )}
      </GraphCard>

      {adSlot?.('after-graph-3')}

      <GraphCard about={text.visitDateHistory} howToRead={text.howToRead}>
        <VisitDateHistory data={data} text={text} />
      </GraphCard>
    </>
  )
}

/** The lowest, median and highest upcoming price, ahead of the graphs. */
function AtAGlance({ upcoming, text }: { upcoming: UpcomingPrice[]; text: Messages }) {
  const summary = summarise(upcoming)
  if (summary === null) {
    return null
  }
  const count = (template: string, number: number) => template.replace('{count}', String(number))
  const dates = ({ visitDates }: PricedDates) =>
    visitDates.length === 1
      ? shortDate(visitDates[0], text)
      : `${shortDate(visitDates[0], text)} ${count(text.atAGlance.moreDates, visitDates.length - 1)}`

  return (
    <Grid columns={{ minWidth: 240, max: 3 }} gap={4}>
      <Figure
        label={text.atAGlance.lowest}
        value={summary.lowest.price}
        note={dates(summary.lowest)}
      />
      <Figure
        label={text.atAGlance.median}
        value={summary.median}
        note={count(text.atAGlance.acrossDates, summary.counted)}
      />
      <Figure
        label={text.atAGlance.highest}
        value={summary.highest.price}
        note={dates(summary.highest)}
      />
    </Grid>
  )
}

function Figure(props: { label: string; value: number; note: string }) {
  return (
    <Card padding={5}>
      <VStack gap={1}>
        <Text size="lg" color="secondary">
          {props.label}
        </Text>
        <Text type="display-2" weight="bold">
          {yen(props.value)}
        </Text>
        <Text size="lg" color="secondary">
          {props.note}
        </Text>
      </VStack>
    </Card>
  )
}

/** One graph on its card: what it is, the graph, then how to read it for those who ask. */
function GraphCard(props: {
  about: Messages['upcomingPrices']
  howToRead: string
  children: ReactNode
}) {
  return (
    <section>
      <Card padding={6}>
        <VStack gap={4}>
          <VStack gap={1}>
            <Heading level={2} type="display-3" weight="bold">
              {props.about.title}
            </Heading>
            <Text size="lg" color="secondary">
              {props.about.summary}
            </Text>
          </VStack>
          {props.children}
          <Collapsible
            trigger={
              <Text size="lg" weight="semibold">
                {props.howToRead}
              </Text>
            }
            defaultIsOpen={false}
            chevronPosition="start"
          >
            <VStack gap={2} style={{ paddingBlockStart: 'var(--spacing-2)' }}>
              {props.about.details.map((paragraph) => (
                <Text key={paragraph} as="p" size="lg" color="secondary">
                  {paragraph}
                </Text>
              ))}
            </VStack>
          </Collapsible>
        </VStack>
      </Card>
    </section>
  )
}

function VisitDateHistory({ data, text }: { data: DataFile; text: Messages }) {
  const [picked, setPicked] = useState<string>()
  const visitDates = observedVisitDates(data)
  const visitDate = picked ?? nearestUpcomingVisitDate(data, todayInJapan())

  if (visitDate === null) {
    return <EmptyState title={text.noData} isCompact />
  }
  const observed = new Set(visitDates)

  return (
    <>
      <HStack align="center" gap={3} wrap="wrap">
        <Text size="lg" weight="semibold" aria-hidden>
          {text.visitDateHistory.pick}
        </Text>
        <DateInput
          label={text.visitDateHistory.pick}
          isLabelHidden
          // The data file's dates are already in the picker's own format.
          value={visitDate as ISODateString}
          onChange={(value) => value && setPicked(value)}
          min={visitDates[0] as ISODateString}
          max={visitDates.at(-1) as ISODateString}
          dateConstraints={[(date) => observed.has(calendarDay(date))]}
          format="date_weekday"
          presentation="adaptive-bottom-sheet"
          size="lg"
          width={300}
        />
      </HStack>
      <Graph
        spec={visitDateHistoryGraph(data, visitDate, text.graphs)}
        label={text.visitDateHistory.title}
      />
    </>
  )
}

/** A calendar day as a short date in the reader's language: Sat, Nov 28. */
function shortDate(day: string, text: Messages): string {
  return new Intl.DateTimeFormat(text.locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`))
}

/** Today's date where the park is. */
function todayInJapan(): string {
  // The Canadian English format is the ISO one: 2026-11-21.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(new Date())
}

/** The calendar day the date picker means by one of its dates. */
function calendarDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
