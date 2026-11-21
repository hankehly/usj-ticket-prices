import { expect, test } from 'vitest'
import { pickLanguage } from './language'

test('a browser set to Japanese gets Japanese', () => {
  expect(pickLanguage(['ja-JP', 'ja', 'en-US'])).toBe('ja')
})

test('a browser set to English gets English, even when it also lists Japanese', () => {
  expect(pickLanguage(['en-US', 'ja'])).toBe('en')
})

test('the first language the page speaks wins over ones it does not', () => {
  expect(pickLanguage(['fr-FR', 'ja', 'en'])).toBe('ja')
})

test('a browser set to neither language gets English', () => {
  expect(pickLanguage(['fr-FR', 'de'])).toBe('en')
  expect(pickLanguage([])).toBe('en')
})
