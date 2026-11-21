import { InternationalizationProvider } from '@astryxdesign/core/i18n'
import jaJP from '@astryxdesign/core/locales/ja-JP.generated.js'
import { Theme } from '@astryxdesign/core/theme'
import { neutralTheme } from '@astryxdesign/theme-neutral/built'
import { useEffect, useState } from 'react'
import { type LoadState, loadDataFile } from './dataFile'
import { type Language, pickLanguage } from './language'
import { messages } from './messages'
import { Page } from './Page'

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

  return (
    <Theme theme={neutralTheme}>
      <InternationalizationProvider locale={text.locale} messages={{ 'ja-JP': jaJP }}>
        <Page text={text} language={language} onLanguageChange={setLanguage} load={load} />
      </InternationalizationProvider>
    </Theme>
  )
}
