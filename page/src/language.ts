export const LANGUAGES = ['en', 'ja'] as const

export type Language = (typeof LANGUAGES)[number]

/**
 * The language the page opens in: the first of the visitor's preferred
 * languages that the page speaks, or English when it speaks none of them.
 *
 * `preferred` is the browser's list, most wanted first, such as
 * `navigator.languages`.
 */
export function pickLanguage(preferred: readonly string[]): Language {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0]
    const spoken = LANGUAGES.find((each) => each === language)
    if (spoken) {
      return spoken
    }
  }
  return 'en'
}
