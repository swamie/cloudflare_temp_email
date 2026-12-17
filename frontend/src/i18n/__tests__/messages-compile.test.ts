import { describe, expect, test } from 'vitest'
import { createI18n } from 'vue-i18n'
import { I18N_MESSAGES } from '../messages'

// Every message must compile in every language. A bare "@", "|" or an
// unclosed "{" breaks a label at runtime, so catch it here instead.
describe('i18n messages', () => {
  for (const [locale, messages] of Object.entries(I18N_MESSAGES)) {
    test(`all ${locale} messages compile`, () => {
      const i18n = createI18n({ legacy: false, locale, messages: { [locale]: messages }, missingWarn: false, fallbackWarn: false, warnHtmlMessage: false })
      const broken: string[] = []
      const walk = (node: Record<string, unknown>, prefix: string) => {
        for (const [key, value] of Object.entries(node)) {
          const path = prefix ? `${prefix}.${key}` : key
          if (typeof value === 'string') {
            try {
              i18n.global.t(path, {})
            } catch {
              broken.push(path)
            }
          } else if (value && typeof value === 'object') {
            walk(value as Record<string, unknown>, path)
          }
        }
      }
      walk(messages as Record<string, unknown>, '')
      expect(broken).toEqual([])
    })
  }
})
