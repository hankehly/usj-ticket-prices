import { expect, test } from 'vitest'
import { messages } from './messages'

/** Every piece of text in a set of messages, however deeply it is nested. */
function everyText(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value]
  }
  if (value !== null && typeof value === 'object') {
    return Object.values(value).flatMap(everyText)
  }
  return []
}

test('the page never says sold out, in either language', () => {
  const soldOut = /sold[\s-]*out|売り?切れ?|完売/i

  expect(everyText(messages).filter((text) => soldOut.test(text))).toEqual([])
})

test.each(['en', 'ja'] as const)('the %s page names its source and says it is not affiliated', (language) => {
  const text = messages[language]

  expect(text.sourceName).toContain('usjticketing.com')
  expect(text.notAffiliated).toMatch(/not affiliated with Universal Studios Japan|ユニバーサル・スタジオ・ジャパン.*関係ありません/)
})
