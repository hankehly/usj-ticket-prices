import type { ISODateString } from '@astryxdesign/core/Calendar'
import { DateInput } from '@astryxdesign/core/DateInput'
import { EmptyState } from '@astryxdesign/core/EmptyState'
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
  upcomingPricesGraph,
  visitDateHistoryGraph,
} from './graphs'
import { LANGUAGES, type Language } from './language'
import type { Messages } from './messages'

const SOURCE_ADDRESS = 'https://www.usjticketing.com/'

/** What each language calls itself, whichever language the page is in. */
const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', ja: '日本語' }

interface PageProps {
  text: Messages
  language: Language
  onLanguageChange: (language: Language) => void
  load: LoadState
}

export function Page({ text, language, onLanguageChange, load }: PageProps) {
  return (
    <VStack as="main" gap={8} padding={4} maxWidth={960} style={{ marginInline: 'auto' }}>
      <VStack as="header" gap={3}>
        <HStack justify="between" align="center" wrap="wrap" gap={3}>
          <Heading level={1}>{text.title}</Heading>
          <SegmentedControl
            label={text.language}
            value={language}
            onChange={(value) => onLanguageChange(value as Language)}
            size="sm"
          >
            {LANGUAGES.map((each) => (
              <SegmentedControlItem key={each} value={each} label={LANGUAGE_NAMES[each]} />
            ))}
          </SegmentedControl>
        </HStack>
        <Text>{text.lead}</Text>
        <VStack gap={1}>
          <Text color="secondary">
            {text.latestSnapshot}: {latestSnapshot(load, text)}
          </Text>
          <Text color="secondary">
            {text.source}:{' '}
            <Link href={SOURCE_ADDRESS} isExternalLink>
              {text.sourceName}
            </Link>
          </Text>
          <Text color="secondary">{text.notAffiliated}</Text>
        </VStack>
      </VStack>

      {load.status === 'loading' && <Spinner size="lg" label={text.loading} />}
      {load.status === 'failed' && (
        <EmptyState title={text.loadFailed} description={text.loadFailedHelp} headingLevel={2} />
      )}
      {load.status === 'ready' && <Graphs data={load.data} text={text} />}
    </VStack>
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

function Graphs({ data, text }: { data: DataFile; text: Messages }) {
  const progress = leadTimeProgress(data)

  return (
    <>
      <GraphSection title={text.upcomingPrices.title} about={text.upcomingPrices.about}>
        {data.upcoming_prices.length > 0 ? (
          <Graph spec={upcomingPricesGraph(data, text.graphs)} label={text.upcomingPrices.title} />
        ) : (
          <EmptyState title={text.noData} isCompact />
        )}
      </GraphSection>

      <GraphSection title={text.priceByWeekday.title} about={text.priceByWeekday.about}>
        {data.final_prices.length > 0 ? (
          <Graph spec={priceByWeekdayGraph(data, text.graphs)} label={text.priceByWeekday.title} />
        ) : (
          <EmptyState title={text.noData} isCompact />
        )}
      </GraphSection>

      <GraphSection title={text.changeByLeadTime.title} about={text.changeByLeadTime.about}>
        {progress === 'empty' ? (
          <EmptyState
            title={text.changeByLeadTime.emptyTitle}
            description={text.changeByLeadTime.takesTwoMonths}
            isCompact
          />
        ) : (
          <>
            {progress === 'filling' && <Text>{text.changeByLeadTime.takesTwoMonths}</Text>}
            <Graph
              spec={changeByLeadTimeGraph(data, text.graphs)}
              label={text.changeByLeadTime.title}
            />
          </>
        )}
      </GraphSection>

      <GraphSection title={text.visitDateHistory.title} about={text.visitDateHistory.about}>
        <VisitDateHistory data={data} text={text} />
      </GraphSection>
    </>
  )
}

function GraphSection(props: { title: string; about: string; children: ReactNode }) {
  return (
    <VStack as="section" gap={3}>
      <Heading level={2}>{props.title}</Heading>
      <Text color="secondary">{props.about}</Text>
      {props.children}
    </VStack>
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
      <DateInput
        label={text.visitDateHistory.pick}
        // The data file's dates are already in the picker's own format.
        value={visitDate as ISODateString}
        onChange={(value) => value && setPicked(value)}
        min={visitDates[0] as ISODateString}
        max={visitDates.at(-1) as ISODateString}
        dateConstraints={[(date) => observed.has(calendarDay(date))]}
        format="date_weekday"
        presentation="adaptive-bottom-sheet"
        width={280}
      />
      <Graph
        spec={visitDateHistoryGraph(data, visitDate, text.graphs)}
        label={text.visitDateHistory.title}
      />
    </>
  )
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
