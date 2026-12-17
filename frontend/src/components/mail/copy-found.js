import { copyText } from '../../utils/clipboard'
import { useSnackbar } from '../../utils/snackbar'

// Copy a found code or link and say so in the snackbar. `t` is the
// components.CodeChip translator. Returns true on success.
export async function copyFound(found, t) {
    const snackbar = useSnackbar()
    if (!found) {
        snackbar.show(t('noCode'))
        return false
    }
    const ok = await copyText(found.value)
    if (ok) {
        snackbar.show(found.type === 'link' ? t('linkCopied') : t('codeCopied', { code: found.value }))
    } else {
        snackbar.show(t('copyFailed', { value: found.value }), { duration: 10000 })
    }
    return ok
}
