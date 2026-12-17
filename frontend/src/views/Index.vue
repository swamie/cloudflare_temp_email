<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMessage } from 'naive-ui'
import { CloseRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'

import { useGlobalState } from '../store'
import { api } from '../api'
import { getRouterPathWithLang } from '../utils'
import MailBox from '../components/MailBox.vue'
import SendBox from '../components/SendBox.vue'
import Welcome from './index/Welcome.vue'

// Inbox ("/") and Sent ("/sent"). Without an address it shows the welcome
// screen to create one or sign in.
const { settings, openSettings, searchQuery, composeOpen } = useGlobalState()
const message = useMessage()
const route = useRoute()
const router = useRouter()
const { t, locale } = useScopedI18n('views.Index')

const folder = computed(() => route.path.replace(/^\/(zh|en|es|pt-BR|ja|de)(?=\/|$)/, '').startsWith('/sent') ? 'sent' : 'inbox')

// ?mail_id= link (from webhooks and notifications): show just that email.
const mailIdQuery = computed(() => {
  const id = Number(route.query.mail_id)
  return Number.isInteger(id) && id > 0 ? id : 0
})
const mailBoxKey = ref(0)
watch(mailIdQuery, () => { mailBoxKey.value++ })

const fetchMailData = async (limit, offset) => {
  if (mailIdQuery.value > 0) {
    const singleMail = await api.fetch(`/api/mail/${mailIdQuery.value}`)
    return singleMail ? { results: [singleMail], count: 1 } : { results: [], count: 0 }
  }
  return await api.fetch(`/api/mails?limit=${limit}&offset=${offset}`)
}

const deleteMail = async (id) => {
  await api.fetch(`/api/mails/${id}`, { method: 'DELETE' })
}

const updateMailReadStatus = async (id, isUnread) => {
  await api.fetch(`/api/mails/${id}/read`, {
    method: 'PATCH',
    body: JSON.stringify({ isUnread }),
    showLoading: false,
  })
}

const fetchSentData = async (limit, offset) => await api.fetch(`/api/sendbox?limit=${limit}&offset=${offset}`)
const deleteSentMail = async (id) => {
  await api.fetch(`/api/sendbox/${id}`, { method: 'DELETE' })
}

const saveToS3 = async (mailId, filename, blob) => {
  try {
    const { url } = await api.fetch('/api/attachment/put_url', {
      method: 'POST',
      body: JSON.stringify({ key: `${mailId}/${filename}` }),
    })
    const formData = new FormData()
    formData.append(filename, blob)
    await fetch(url, { method: 'PUT', body: formData })
    message.success(t('saveToS3Success'))
  } catch (error) {
    console.error(error)
    message.error(error.message || 'save to s3 error')
  }
}

const showAll = async () => {
  await router.push(getRouterPathWithLang('/', locale.value))
}

const openCompose = () => { composeOpen.value = true }
</script>

<template>
  <div class="km-index">
    <div v-if="!settings.fetched" class="km-panel km-index__loading">
      <n-skeleton text :repeat="8" />
    </div>
    <Welcome v-else-if="!settings.address" />
    <template v-else>
      <div v-if="mailIdQuery && folder === 'inbox'" class="km-index__filter">
        <span>{{ t('showingOne', { id: mailIdQuery }) }}</span>
        <button type="button" class="km-icon-btn km-icon-btn--sm" :aria-label="t('showAll')" :title="t('showAll')"
          @click="showAll">
          <n-icon :component="CloseRound" />
        </button>
      </div>
      <MailBox v-if="folder === 'inbox'" :key="`inbox-${mailBoxKey}`" fill enable-shortcuts :open-first="!!mailIdQuery"
        :show-e-mail-to="false" :show-reply="openSettings.enableSendMail" :show-save-s3="openSettings.isS3Enabled"
        :save-to-s3="saveToS3" :enable-user-delete-email="openSettings.enableUserDeleteEmail"
        :fetch-mail-data="fetchMailData" :delete-mail="deleteMail" :search-query="searchQuery"
        :enable-mail-read-status="openSettings.enableMailReadStatus" :update-mail-read-status="updateMailReadStatus"
        @reply="openCompose" @forward="openCompose" />
      <SendBox v-else-if="openSettings.enableSendMail" key="sent" fill :fetch-mail-data="fetchSentData"
        :enable-user-delete-email="openSettings.enableUserDeleteEmail" :delete-mail="deleteSentMail" />
      <div v-else class="km-panel km-panel--padded">{{ t('sendingOff') }}</div>
    </template>
  </div>
</template>

<style scoped>
.km-index {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
}

.km-index > :deep(.km-box),
.km-index > :deep(.km-sent) {
  flex: 1;
  min-height: 0;
}

.km-index__loading {
  flex: 1;
  padding: 24px;
}

.km-index__filter {
  display: flex;
  align-items: center;
  gap: 8px;
  align-self: flex-start;
  margin-bottom: 8px;
  padding: 0 4px 0 12px;
  border-radius: var(--km-radius-sm);
  background: var(--km-accent-soft);
  font-size: 13px;
}
</style>
