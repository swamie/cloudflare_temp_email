import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'

import { useGlobalState } from '../store'
import { DEFAULT_LOCALE, isSupportedLocale, replaceLocaleInFullPath } from '../i18n/utils'
import { getLocaleLabel, SUPPORTED_LOCALES } from '../i18n/locale-registry'

// Language picker logic shared by quick settings and the Settings page.
// The locale lives in the URL prefix, so switching is a route change.
export function useLocaleSwitch() {
    const { locale } = useI18n({ useScope: 'global' })
    const route = useRoute()
    const router = useRouter()
    const { preferredLocale } = useGlobalState()

    const languageOptions = SUPPORTED_LOCALES.map((value) => ({
        label: getLocaleLabel(value),
        value,
        key: value,
    }))

    const currentLocale = computed(() => locale.value)
    const currentLocaleLabel = computed(() =>
        languageOptions.find((opt) => opt.value === locale.value)?.label || locale.value)

    const changeLocale = async (lang) => {
        if (!isSupportedLocale(lang)) return
        const currentFullPath = route.fullPath
        const targetFullPath = replaceLocaleInFullPath(currentFullPath, lang)
        if (lang === locale.value && targetFullPath === currentFullPath) return
        if (lang === DEFAULT_LOCALE) preferredLocale.value = DEFAULT_LOCALE

        let switched = false
        try {
            await router.push({ path: targetFullPath, force: true })
            switched = router.currentRoute.value.fullPath === targetFullPath
            if (!switched) {
                await router.replace({ path: targetFullPath, force: true })
                switched = router.currentRoute.value.fullPath === targetFullPath
            }
        } catch (error) {
            console.error('Failed to switch locale', error)
        }
        if (switched) preferredLocale.value = lang
    }

    return { languageOptions, currentLocale, currentLocaleLabel, changeLocale }
}
