// Small formatting helpers for the mail list and the open email.

// "Jane Doe <jane@example.com>" -> { name: "Jane Doe", address: "jane@example.com" }
export function parseSender(source) {
    const value = String(source || '').trim()
    const match = value.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
    if (match) {
        const address = match[2].trim()
        const name = match[1].trim()
        return { name: name || address, address }
    }
    return { name: value, address: value }
}

// API dates are UTC "YYYY-MM-DD HH:MM:SS" strings.
export function parseUtc(created) {
    if (!created) return null
    const date = new Date(`${String(created).replace(' ', 'T')}Z`)
    return Number.isNaN(date.getTime()) ? null : date
}

// List time: "3:42 PM" today, "Mar 5" this year, "3/5/24" before that.
export function formatListDate(created, { utc = false, locale, now = new Date() } = {}) {
    const date = parseUtc(created)
    if (!date) return created || ''
    const timeZone = utc ? 'UTC' : undefined
    const sameDay = (a, b) => a.toLocaleDateString('en-CA', { timeZone }) === b.toLocaleDateString('en-CA', { timeZone })
    if (sameDay(date, now)) {
        return date.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', timeZone })
    }
    const sameYear = date.toLocaleDateString('en-CA', { year: 'numeric', timeZone }) === now.toLocaleDateString('en-CA', { year: 'numeric', timeZone })
    if (sameYear) {
        return date.toLocaleDateString(locale, { month: 'short', day: 'numeric', timeZone })
    }
    return date.toLocaleDateString(locale, { year: '2-digit', month: 'numeric', day: 'numeric', timeZone })
}

// Full date for tooltips and the open email: "Tue, Dec 17, 2026, 3:42 PM".
export function formatFullDate(created, { utc = false, locale } = {}) {
    const date = parseUtc(created)
    if (!date) return created || ''
    return date.toLocaleString(locale, {
        weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
        hour: 'numeric', minute: '2-digit', timeZone: utc ? 'UTC' : undefined,
        timeZoneName: utc ? 'short' : undefined,
    })
}

import { htmlToText } from './extract-code'

// Readable plain text of a parsed mail, for previews. HTML bodies go
// through htmlToText (keeps word breaks, drops hidden preheaders).
const plainCache = new WeakMap()
export function mailPlainText(mail) {
    if (!mail || typeof mail !== 'object') return ''
    if (plainCache.has(mail)) return plainCache.get(mail)
    const body = String(mail.message || '')
    const value = /<[a-z!][^>]*>/i.test(body) ? htmlToText(body) : (mail.text || body)
    plainCache.set(mail, value)
    return value
}

// One-line preview text for the list row.
export function makeSnippet(text, max = 200) {
    return String(text || '').replace(/\s+/g, ' ').trim().slice(0, max)
}

// First letter for the round avatar on mobile.
export function avatarLetter(name) {
    const ch = String(name || '?').trim().replace(/^["'<]+/, '').charAt(0)
    return ch ? ch.toUpperCase() : '?'
}

// Stable colour per sender for the avatar circle.
const AVATAR_COLORS = ['#1a73e8', '#e8710a', '#188038', '#a142f4', '#d93025', '#12863a', '#b06000', '#007b83', '#c5221f', '#5f6368']
export function avatarColor(seed) {
    let hash = 0
    for (const ch of String(seed || '')) hash = (hash * 31 + ch.charCodeAt(0)) | 0
    return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}
