// Copy text to the clipboard. Uses the async Clipboard API when the page is
// allowed to (HTTPS, modern browser), otherwise a hidden textarea and
// execCommand('copy'). Resolves to true when one of them worked.
export async function copyText(text) {
    const value = String(text ?? '')
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && window.isSecureContext !== false) {
        try {
            await navigator.clipboard.writeText(value)
            return true
        } catch {
            // fall through to the textarea fallback
        }
    }
    return legacyCopy(value)
}

export function legacyCopy(value) {
    if (typeof document === 'undefined') return false
    const textarea = document.createElement('textarea')
    textarea.value = value
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.top = '-1000px'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    const selection = document.getSelection()
    const previous = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null
    textarea.select()
    textarea.setSelectionRange(0, value.length)
    let ok = false
    try {
        ok = document.execCommand('copy')
    } catch {
        ok = false
    }
    document.body.removeChild(textarea)
    if (previous && selection) {
        selection.removeAllRanges()
        selection.addRange(previous)
    }
    return ok
}
