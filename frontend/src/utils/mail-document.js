import DOMPurify from 'dompurify'
import { blockRemoteContent } from './remote-content-policy'

// Builds the standalone HTML documents an email body is shown in: the
// sandboxed iframe, the print view and "open in new window". The email's HTML
// never touches the app's own DOM.
//
// Three layers keep it contained:
// 1. DOMPurify strips scripts, event handlers, forms and frames.
// 2. A Content-Security-Policy <meta> forbids scripts and, unless the user
//    chose to show images, every remote request.
// 3. The iframe is sandboxed without allow-scripts.

const purifier = typeof window !== 'undefined' ? DOMPurify(window) : null

// Every link opens in a new tab with no way back into the app.
purifier?.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A' || node.tagName === 'AREA') {
        node.setAttribute('target', '_blank')
        node.setAttribute('rel', 'noopener noreferrer')
    }
})

const ALLOWED_URI_REGEXP =
    /^(?:(?:https?|mailto|tel|callto|sms|cid|blob|data):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i

export function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// Plain-text email -> HTML with clickable links.
export function textToHtml(text) {
    const escaped = escapeHtml(text)
    const linked = escaped.replace(/\bhttps?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g,
        (url) => `<a href="${url}">${url}</a>`)
    return `<div class="km-plain">${linked}</div>`
}

// True when `message` is real HTML rather than the text part used as a fallback.
export function isHtmlBody(mail) {
    const message = mail?.message || ''
    if (!message) return false
    if (mail.text && message === mail.text) return false
    return /<\/?[a-z][\s\S]*>/i.test(message)
}

function sanitize(html) {
    if (!purifier) return ''
    return purifier.sanitize(html, {
        WHOLE_DOCUMENT: false,
        ALLOWED_URI_REGEXP,
        ADD_TAGS: ['style'],
        ADD_ATTR: ['target'],
        FORBID_TAGS: ['script', 'iframe', 'frame', 'frameset', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'base', 'meta', 'link', 'portal', 'template', 'noscript'],
        FORBID_ATTR: ['action', 'formaction'],
        FORCE_BODY: true,
    })
}

// Returns { body, blocked } where body is safe HTML for the email part.
export function prepareMailBody(mail, { showImages = false } = {}) {
    if (!isHtmlBody(mail)) {
        return { body: textToHtml(mail?.text || mail?.message || ''), blocked: 0 }
    }
    let html = mail.message
    let blocked = 0
    if (!showImages) {
        const result = blockRemoteContent(html)
        html = result.html
        blocked = result.blocked
    }
    return { body: sanitize(html), blocked }
}

const BASE_STYLE = `
html,body{margin:0;padding:0;background:#fff;color:#222;}
body{display:flow-root;font:14px/1.5 Roboto,'Segoe UI',system-ui,-apple-system,Arial,sans-serif;overflow-wrap:anywhere;word-wrap:break-word;}
img{max-width:100%;height:auto;}
table{max-width:100%;}
pre{white-space:pre-wrap;}
a{color:#0b57d0;}
.km-plain{white-space:pre-wrap;font:inherit;}
`

function csp(showImages) {
    const remote = showImages ? ' https: http:' : ''
    return [
        "default-src 'none'",
        `img-src data: blob: cid:${remote}`,
        `style-src 'unsafe-inline'${remote}`,
        `font-src data:${remote}`,
        `media-src data: blob:${remote}`,
        "script-src 'none'",
        "form-action 'none'",
        "frame-src 'none'",
    ].join('; ')
}

// Full document for the iframe / new window / print.
// `header` is optional trusted HTML (already escaped) shown above the body.
export function buildMailDocument(body, { showImages = false, header = '', title = '' } = {}) {
    return `<!DOCTYPE html><html><head><meta charset="utf-8">`
        + `<meta http-equiv="Content-Security-Policy" content="${csp(showImages)}">`
        + `<meta name="referrer" content="no-referrer">`
        + `<meta name="viewport" content="width=device-width, initial-scale=1">`
        + `<base target="_blank">`
        + (title ? `<title>${escapeHtml(title)}</title>` : '')
        + `<style>${BASE_STYLE}</style></head><body>${header}${body}</body></html>`
}

// Header block for print and new-window views.
export function buildPrintHeader({ subject, from, to, date }) {
    const row = (label, value) => value
        ? `<div style="color:#444746;font-size:13px;margin:2px 0"><b style="color:#1f1f1f;font-weight:500">${escapeHtml(label)}</b> ${escapeHtml(value)}</div>`
        : ''
    return `<div style="font-family:Roboto,Arial,sans-serif;border-bottom:1px solid #dadce0;padding:0 0 12px;margin:0 0 16px">`
        + `<div style="font-size:12px;color:#747775;margin-bottom:8px">Kimolo Mail</div>`
        + `<h1 style="font-size:22px;font-weight:400;margin:0 0 8px">${escapeHtml(subject)}</h1>`
        + row('From:', from) + row('To:', to) + row('Date:', date)
        + `</div>`
}
