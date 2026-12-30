<script setup>
import { darkTheme } from 'naive-ui'
import { computed, onMounted, watchEffect } from 'vue'
import { useHead } from '@unhead/vue'
import { useI18n } from 'vue-i18n'
import { useGlobalState } from './store'
import { useIsMobile } from './utils/composables'
import AppShell from './components/layout/AppShell.vue'
import { getNaiveLocaleConfig } from './i18n/naive-locale'
import { DEFAULT_LOCALE, isSupportedLocale } from './i18n/utils'
import { APP_CONFIG } from './config'
import { themeOverrides, cssVars } from './theme/tokens'

const { isDark, loading, telegramApp, isTelegram } = useGlobalState()
const adClient = APP_CONFIG.GOOGLE_AD_CLIENT
const adSlot = APP_CONFIG.GOOGLE_AD_SLOT
const { locale } = useI18n({ useScope: 'global' })
const theme = computed(() => isDark.value ? darkTheme : null)
const overrides = computed(() => themeOverrides(isDark.value ? 'dark' : 'light'))
const localeConfig = computed(() => getNaiveLocaleConfig(isSupportedLocale(locale.value) ? locale.value : DEFAULT_LOCALE))
const isMobile = useIsMobile()
const showAd = computed(() => !isMobile.value && adClient && adSlot)

watchEffect(() => {
  if (typeof document === 'undefined') return
  for (const [k, v] of Object.entries(cssVars(isDark.value ? 'dark' : 'light'))) {
    document.documentElement.style.setProperty(k, v)
  }
  document.documentElement.style.colorScheme = isDark.value ? 'dark' : 'light'
  document.documentElement.dataset.kmMode = isDark.value ? 'dark' : 'light'   // base.css shows the stars in the dark theme
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    meta.setAttribute('content', isDark.value ? '#050507' : '#fbfbfa')
  })
})

watchEffect(() => {
  if (typeof document === 'undefined') return
  document.documentElement.lang = isSupportedLocale(locale.value) ? locale.value : DEFAULT_LOCALE
})

if (showAd.value) {
  useHead({
    script: [{
      src: `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`,
      async: true,
      crossorigin: 'anonymous',
    }],
  })
}

onMounted(async () => {
  const token = APP_CONFIG.CF_WEB_ANALY_TOKEN
  const exist = document.querySelector('script[src="https://static.cloudflareinsights.com/beacon.min.js"]') !== null
  if (token && !exist) {
    const script = document.createElement('script')
    script.defer = true
    script.src = 'https://static.cloudflareinsights.com/beacon.min.js'
    script.dataset.cfBeacon = `{ token: ${token} }`
    document.body.appendChild(script)
  }

  if (showAd.value) {
    (window.adsbygoogle = window.adsbygoogle || []).push({})
  }

  const enableTelegram = APP_CONFIG.IS_TELEGRAM
  if (enableTelegram === true || enableTelegram === 'true') {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://telegram.org/js/telegram-web-app.js'
      script.onload = resolve
      script.onerror = reject
      document.body.appendChild(script)
    })
    telegramApp.value = window.Telegram?.WebApp || {}
    isTelegram.value = !!window.Telegram?.WebApp?.initData
  }
})
</script>

<template>
  <n-config-provider :locale="localeConfig.locale" :date-locale="localeConfig.dateLocale" :theme="theme"
    :theme-overrides="overrides">
    <n-global-style />
    <n-loading-bar-provider>
      <n-dialog-provider>
        <n-notification-provider container-style="margin-top: 64px;">
          <n-message-provider container-style="margin-top: 16px;">
            <AppShell />
            <div v-if="loading" class="km-loading" role="progressbar" aria-busy="true" />
          </n-message-provider>
        </n-notification-provider>
      </n-dialog-provider>
    </n-loading-bar-provider>
  </n-config-provider>
</template>

<style>
@import './theme/base.css';

/* thin progress bar at the top while something loads */
.km-loading {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 5000;
  height: 3px;
  overflow: hidden;
  background: var(--km-accent-soft);
}

.km-loading::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 40%;
  background: var(--km-accent);
  animation: km-loading 1.1s ease-in-out infinite;
}

@keyframes km-loading {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(260%);
  }
}
</style>
