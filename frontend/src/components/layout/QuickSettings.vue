<script setup>
import { onKeyStroke } from '@vueuse/core'
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { SettingsOutlined, CloseRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { getRouterPathWithLang } from '../../utils'
import { useLocaleSwitch } from '../../utils/use-locale-switch'

// The gear in the top bar: the few settings people change often, plus a
// link to the full Settings page.
const router = useRouter()
const { isDark, mailDensity, readingPane } = useGlobalState()
const { t, locale } = useScopedI18n('components.QuickSettings')
const { languageOptions, currentLocale, changeLocale } = useLocaleSwitch()

const open = ref(false)
onKeyStroke('Escape', () => { open.value = false })

const seeAll = async () => {
  open.value = false
  await router.push(getRouterPathWithLang('/settings', locale.value))
}
</script>

<template>
  <n-popover v-model:show="open" trigger="click" placement="bottom-end" :show-arrow="false" raw>
    <template #trigger>
      <button type="button" class="km-icon-btn" :title="t('title')" :aria-label="t('title')" data-testid="quick-settings">
        <n-icon :component="SettingsOutlined" />
      </button>
    </template>
    <div class="km-qs" role="dialog" :aria-label="t('title')">
      <div class="km-qs__head">
        <span>{{ t('title') }}</span>
        <button type="button" class="km-icon-btn km-icon-btn--sm" :aria-label="t('close')" @click="open = false">
          <n-icon :component="CloseRound" />
        </button>
      </div>
      <n-button secondary block class="km-qs__all" data-testid="see-all-settings" @click="seeAll">
        {{ t('seeAll') }}
      </n-button>

      <section class="km-qs__section">
        <h3>{{ t('theme') }}</h3>
        <n-radio-group :value="isDark ? 'dark' : 'light'" @update:value="(v) => (isDark = v === 'dark')">
          <n-space vertical :size="4">
            <n-radio value="light" data-testid="theme-light">{{ t('light') }}</n-radio>
            <n-radio value="dark" data-testid="theme-dark">{{ t('dark') }}</n-radio>
          </n-space>
        </n-radio-group>
      </section>

      <section class="km-qs__section">
        <h3>{{ t('density') }}</h3>
        <n-radio-group v-model:value="mailDensity">
          <n-space vertical :size="4">
            <n-radio value="default">{{ t('densityDefault') }}</n-radio>
            <n-radio value="comfortable">{{ t('densityComfortable') }}</n-radio>
            <n-radio value="compact">{{ t('densityCompact') }}</n-radio>
          </n-space>
        </n-radio-group>
      </section>

      <section class="km-qs__section">
        <h3>{{ t('readingPane') }}</h3>
        <n-radio-group v-model:value="readingPane">
          <n-space vertical :size="4">
            <n-radio value="none">{{ t('noSplit') }}</n-radio>
            <n-radio value="right">{{ t('rightOfInbox') }}</n-radio>
          </n-space>
        </n-radio-group>
      </section>

      <section class="km-qs__section">
        <h3>{{ t('language') }}</h3>
        <n-select :value="currentLocale" :options="languageOptions" data-testid="language-select"
          @update:value="changeLocale" />
      </section>
    </div>
  </n-popover>
</template>

<style scoped>
.km-qs {
  width: 300px;
  max-height: calc(100vh - 80px);
  overflow: auto;
  padding: 8px 16px 16px;
  border-radius: var(--km-radius-lg);
  background: var(--km-raised);
  box-shadow: var(--km-shadow);
}

.km-qs__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 0 8px;
  font-size: 16px;
}

.km-qs__all {
  margin-bottom: 8px;
}

.km-qs__section {
  padding: 12px 0;
  border-top: 1px solid var(--km-line-soft);
}

.km-qs__section h3 {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--km-muted);
}
</style>
