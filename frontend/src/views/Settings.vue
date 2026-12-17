<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useScopedI18n } from '@/i18n/app'

import { useGlobalState } from '../store'
import GeneralSettings from './settings/GeneralSettings.vue'
import AccountSettings from './index/AccountSettings.vue'
import AutoReply from './index/AutoReply.vue'
import Webhook from './index/Webhook.vue'
import Attachment from './index/Attachment.vue'
import About from './common/About.vue'

// One Settings page with tabs (replaces the old "Mailbox settings" and
// "Appearance" tabs). The open tab is kept in ?tab= so it can be linked.
const route = useRoute()
const router = useRouter()
const { settings, openSettings } = useGlobalState()
const { t } = useScopedI18n('views.Settings')

const tabs = computed(() => [
  { name: 'general', label: t('general'), show: true },
  { name: 'address', label: t('address'), show: !!settings.value.address },
  { name: 'auto_reply', label: t('autoReply'), show: !!settings.value.address && openSettings.value.enableAutoReply },
  { name: 'webhook', label: t('webhook'), show: !!settings.value.address && openSettings.value.enableWebhook },
  { name: 'attachments', label: t('attachments'), show: !!settings.value.address && openSettings.value.isS3Enabled },
  { name: 'about', label: t('about'), show: openSettings.value.enableIndexAbout },
].filter((tab) => tab.show))

const tab = computed({
  get: () => tabs.value.some((x) => x.name === route.query.tab) ? route.query.tab : 'general',
  set: (value) => router.replace({ query: { ...route.query, tab: value } }),
})
</script>

<template>
  <div class="km-settings km-panel" data-testid="settings-page">
    <h1 class="km-settings__title">{{ t('title') }}</h1>
    <n-tabs v-model:value="tab" type="line" class="km-main-tabs" animated>
      <n-tab-pane v-for="item in tabs" :key="item.name" :name="item.name" :tab="item.label">
        <GeneralSettings v-if="item.name === 'general'" />
        <AccountSettings v-else-if="item.name === 'address'" />
        <AutoReply v-else-if="item.name === 'auto_reply'" />
        <Webhook v-else-if="item.name === 'webhook'" />
        <Attachment v-else-if="item.name === 'attachments'" />
        <About v-else-if="item.name === 'about'" />
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<style scoped>
.km-settings {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px 24px 32px;
}

.km-settings__title {
  margin: 4px 0 8px;
  font-size: 22px;
  font-weight: 400;
}

@media (max-width: 767px) {
  .km-settings {
    padding: 12px 16px 32px;
    border-radius: 0;
  }
}
</style>
