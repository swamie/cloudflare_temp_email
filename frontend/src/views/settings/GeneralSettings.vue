<script setup>
import { computed } from 'vue'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { useLocaleSwitch } from '../../utils/use-locale-switch'

// Display and behaviour settings. All stored in this browser only.
const {
  isDark, mailDensity, readingPane, mailPageSize, autoRefresh, configAutoRefreshInterval, alwaysShowImages,
  preferShowTextMail, useUTCDate, keyboardShortcuts,
} = useGlobalState()
const { t } = useScopedI18n('views.settings.GeneralSettings')
const { languageOptions, currentLocale, changeLocale } = useLocaleSwitch()

const pageSizeOptions = [20, 50, 100].map((n) => ({ label: String(n), value: n }))

const refreshValue = computed({
  get: () => autoRefresh.value ? Number(configAutoRefreshInterval.value) || 60 : 0,
  set: (value) => {
    autoRefresh.value = value > 0
    if (value > 0) configAutoRefreshInterval.value = value
  },
})

const refreshOptions = computed(() => {
  const options = [
    { label: t('refreshOff'), value: 0 },
    { label: t('refresh30s'), value: 30 },
    { label: t('refresh1m'), value: 60 },
    { label: t('refresh5m'), value: 300 },
  ]
  // keep an older custom interval selectable
  if (refreshValue.value && !options.some((o) => o.value === refreshValue.value)) {
    options.push({ label: t('refreshSeconds', { n: refreshValue.value }), value: refreshValue.value })
  }
  return options
})

const theme = computed({
  get: () => isDark.value ? 'dark' : 'light',
  set: (value) => { isDark.value = value === 'dark' },
})
</script>

<template>
  <div class="km-set" data-testid="general-settings">
    <div class="km-set__row">
      <div class="km-set__label">{{ t('language') }}</div>
      <div class="km-set__control">
        <n-select class="km-set__select" :value="currentLocale" :options="languageOptions"
          @update:value="changeLocale" />
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('theme') }}</div>
      <div class="km-set__control">
        <n-radio-group v-model:value="theme">
          <n-space vertical>
            <n-radio value="light">{{ t('light') }}</n-radio>
            <n-radio value="dark">{{ t('dark') }}</n-radio>
          </n-space>
        </n-radio-group>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('density') }}</div>
      <div class="km-set__control">
        <n-radio-group v-model:value="mailDensity">
          <n-space vertical>
            <n-radio value="default">{{ t('densityDefault') }}</n-radio>
            <n-radio value="comfortable">{{ t('densityComfortable') }}</n-radio>
            <n-radio value="compact">{{ t('densityCompact') }}</n-radio>
          </n-space>
        </n-radio-group>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('readingPane') }}</div>
      <div class="km-set__control">
        <n-radio-group v-model:value="readingPane">
          <n-space vertical>
            <n-radio value="none">{{ t('noSplit') }}</n-radio>
            <n-radio value="right">{{ t('rightOfInbox') }}</n-radio>
          </n-space>
        </n-radio-group>
        <div class="km-set__help">{{ t('readingPaneHelp') }}</div>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('pageSize') }}</div>
      <div class="km-set__control km-set__inline">
        <span>{{ t('pageSizeBefore') }}</span>
        <n-select class="km-set__small" v-model:value="mailPageSize" :options="pageSizeOptions" />
        <span>{{ t('pageSizeAfter') }}</span>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('autoRefresh') }}</div>
      <div class="km-set__control">
        <n-select class="km-set__select" v-model:value="refreshValue" :options="refreshOptions"
          data-testid="auto-refresh-select" />
        <div class="km-set__help">{{ t('autoRefreshHelp') }}</div>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('images') }}</div>
      <div class="km-set__control">
        <n-radio-group :value="alwaysShowImages ? 'always' : 'ask'"
          @update:value="(v) => (alwaysShowImages = v === 'always')">
          <n-space vertical>
            <n-radio value="ask">{{ t('imagesAsk') }}</n-radio>
            <n-radio value="always">{{ t('imagesAlways') }}</n-radio>
          </n-space>
        </n-radio-group>
        <div class="km-set__help">{{ t('imagesHelp') }}</div>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('openAs') }}</div>
      <div class="km-set__control">
        <n-radio-group :value="preferShowTextMail ? 'text' : 'formatted'"
          @update:value="(v) => (preferShowTextMail = v === 'text')">
          <n-space vertical>
            <n-radio value="formatted">{{ t('openFormatted') }}</n-radio>
            <n-radio value="text">{{ t('openPlainText') }}</n-radio>
          </n-space>
        </n-radio-group>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('dates') }}</div>
      <div class="km-set__control">
        <n-radio-group :value="useUTCDate ? 'utc' : 'local'" @update:value="(v) => (useUTCDate = v === 'utc')">
          <n-space vertical>
            <n-radio value="local">{{ t('datesLocal') }}</n-radio>
            <n-radio value="utc">{{ t('datesUtc') }}</n-radio>
          </n-space>
        </n-radio-group>
      </div>
    </div>
    <div class="km-set__row">
      <div class="km-set__label">{{ t('shortcuts') }}</div>
      <div class="km-set__control">
        <n-radio-group :value="keyboardShortcuts ? 'on' : 'off'"
          @update:value="(v) => (keyboardShortcuts = v === 'on')">
          <n-space vertical>
            <n-radio value="on">{{ t('shortcutsOn') }}</n-radio>
            <n-radio value="off">{{ t('shortcutsOff') }}</n-radio>
          </n-space>
        </n-radio-group>
        <div class="km-set__help">{{ t('shortcutsHelp') }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.km-set__row {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--km-line-soft);
}

.km-set__label {
  font-weight: 500;
}

.km-set__control {
  min-width: 0;
}

.km-set__select {
  max-width: 280px;
}

.km-set__small {
  width: 96px;
}

.km-set__inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.km-set__help {
  margin-top: 6px;
  color: var(--km-muted);
  font-size: 13px;
}

@media (max-width: 767px) {
  .km-set__row {
    grid-template-columns: 1fr;
    gap: 8px;
  }
}
</style>
