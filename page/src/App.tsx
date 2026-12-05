import { InternationalizationProvider } from '@astryxdesign/core/i18n'
import jaJP from '@astryxdesign/core/locales/ja-JP.generated.js'
import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { lazy, Suspense, useEffect, useState } from 'react'
import { type LoadState, loadDataFile } from './dataFile'
import { type Language, pickLanguage } from './language'
import type { Look } from './look'
import { messages } from './messages'
import { Page } from './Page'

/** The look every visitor gets. */
const PLAIN: Look = { theme: neutralTheme, mode: 'system' }

// The controls for trying out other looks exist only under the dev server.
// A built page leaves the whole file out, with its themes and fake ads.
const LocalPreview = import.meta.env.DEV ? lazy(() => import('./preview/LocalPreview')) : null

export function App() {
  const [language, setLanguage] = useState<Language>(() => pickLanguage(navigator.languages))
  const [load, setLoad] = useState<LoadState>({ status: 'loading' })
  const text = messages[language]

  useEffect(() => {
    let current = true
    loadDataFile().then(
      (data) => current && setLoad({ status: 'ready', data }),
      () => current && setLoad({ status: 'failed' }),
    )
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = language
    document.title = text.title
  }, [language, text])

  const page = (look: Look) => (
    <Theme theme={look.theme} mode={look.mode}>
      <InternationalizationProvider locale={text.locale} messages={{ 'ja-JP': jaJP }}>
        {look.controls}
        <Page
          text={text}
          language={language}
          onLanguageChange={setLanguage}
          load={load}
          adSlot={look.adSlot}
        />
      </InternationalizationProvider>
    </Theme>
  )

  if (LocalPreview === null) {
    return page(PLAIN)
  }
  return (
    <Suspense fallback={page(PLAIN)}>
      <LocalPreview language={language}>{page}</LocalPreview>
    </Suspense>
  )
}
