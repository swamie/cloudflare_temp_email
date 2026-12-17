<script setup>
import { computed, onMounted, ref } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import {
  RefreshRound, DeleteOutlineRound, ChevronLeftRound, ChevronRightRound, ArrowBackRound, CodeRound, SendOutlined,
} from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../store'
import { useIsMobile } from '../utils/composables'
import { useSnackbar } from '../utils/snackbar'
import { formatListDate, formatFullDate, makeSnippet } from '../utils/mail-format'
import { escapeHtml, textToHtml } from '../utils/mail-document'
import { sanitizeHtml } from '../utils/sanitize-html'
import { blockRemoteContent } from '../utils/remote-content-policy'
import MailFrame from './mail/MailFrame.vue'

const props = defineProps({
  enableUserDeleteEmail: { type: Boolean, default: false },
  showEMailFrom: { type: Boolean, default: false },
  fetchMailData: { type: Function, required: true },
  deleteMail: { type: Function, default: () => { } },
  // fill the parent's height and scroll inside (main sent folder)
  fill: { type: Boolean, default: false },
})

const { t, locale } = useScopedI18n('components.SendBox')
const message = useMessage()
const dialog = useDialog()
const snackbar = useSnackbar()
const isMobile = useIsMobile()
const { loading, useUTCDate, mailPageSize, alwaysShowImages } = useGlobalState()

const data = ref([])
const count = ref(0)
const page = ref(1)
const curMail = ref(null)
const showRaw = ref(false)
const selectedIds = ref([])
const refreshing = ref(false)

const pageSize = computed(() => [20, 50, 100].includes(Number(mailPageSize.value)) ? Number(mailPageSize.value) : 20)

const parseRow = (item) => {
  try {
    const parsed = JSON.parse(item.raw)
    if (parsed.version == 'v2') {
      item.to_mail = parsed.to_name ? `${parsed.to_name} <${parsed.to_mail}>` : parsed.to_mail
      item.subject = parsed.subject
      item.is_html = parsed.is_html
      item.content = parsed.content
    } else {
      item.to_mail = parsed?.personalizations?.map((p) => p.to?.map((to) => to.email).join(',')).join(';')
      item.subject = parsed.subject
      item.is_html = parsed.content?.[0]?.type != 'text/plain'
      item.content = parsed.content?.[0]?.value
    }
    item.raw = JSON.stringify(parsed, null, 2)
  } catch (error) {
    console.log(error)
  }
  const plain = item.is_html ? String(item.content || '').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ') : item.content
  item.snippet = makeSnippet(plain)
  return item
}

const refresh = async () => {
  refreshing.value = true
  try {
    const { results, count: totalCount } = await props.fetchMailData(pageSize.value, (page.value - 1) * pageSize.value)
    data.value = (results || []).map(parseRow)
    if (totalCount > 0 || page.value === 1) count.value = totalCount || 0
    const ids = new Set(data.value.map((m) => m.id))
    selectedIds.value = selectedIds.value.filter((id) => ids.has(id))
    if (curMail.value && !ids.has(curMail.value.id)) curMail.value = null
  } catch (error) {
    message.error(error.message || 'error')
  } finally {
    refreshing.value = false
  }
}

const goToPage = async (next) => {
  page.value = next
  curMail.value = null
  await refresh()
}

const open = (mail) => {
  curMail.value = mail
  showRaw.value = false
}

const body = computed(() => {
  const mail = curMail.value
  if (!mail) return ''
  if (showRaw.value) return `<pre style="white-space:pre-wrap;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace">${escapeHtml(mail.raw)}</pre>`
  if (!mail.is_html) return textToHtml(mail.content || '')
  return alwaysShowImages.value ? sanitizeHtml(mail.content) : blockRemoteContent(mail.content || '').html
})

const toggleCheck = (mail) => {
  const i = selectedIds.value.indexOf(mail.id)
  if (i >= 0) selectedIds.value.splice(i, 1)
  else selectedIds.value.push(mail.id)
}
const allChecked = computed(() => data.value.length > 0 && selectedIds.value.length === data.value.length)
const someChecked = computed(() => selectedIds.value.length > 0 && !allChecked.value)
const toggleAll = () => { selectedIds.value = allChecked.value || someChecked.value ? [] : data.value.map((m) => m.id) }

const deleteMails = (ids) => {
  if (!ids.length) return
  dialog.warning({
    title: ids.length === 1 ? t('deleteOneTitle') : t('deleteManyTitle', { n: ids.length }),
    content: t('deleteBody'),
    positiveText: t('deleteForever'),
    negativeText: t('cancel'),
    onPositiveClick: async () => {
      loading.value = true
      let done = 0
      try {
        for (const id of ids) {
          await props.deleteMail(id)
          done++
        }
      } catch (error) {
        message.error(error.message || 'error')
      } finally {
        loading.value = false
      }
      if (done) snackbar.show(done === 1 ? t('deletedOne') : t('deletedMany', { n: done }))
      if (curMail.value && ids.includes(curMail.value.id)) curMail.value = null
      await refresh()
    },
  })
}

const rangeStart = computed(() => count.value === 0 ? 0 : (page.value - 1) * pageSize.value + 1)
const rangeEnd = computed(() => Math.min(count.value, (page.value - 1) * pageSize.value + data.value.length))

onMounted(refresh)
</script>

<template>
  <div class="km-sent" :class="{ 'km-sent--fill': fill }">
    <template v-if="!curMail">
      <div class="km-tb">
        <n-checkbox v-if="enableUserDeleteEmail" :checked="allChecked" :indeterminate="someChecked"
          :aria-label="t('selectAll')" class="km-tb__check" @update:checked="toggleAll" />
        <button v-if="selectedIds.length && enableUserDeleteEmail" type="button" class="km-icon-btn" :title="t('delete')"
          :aria-label="t('delete')" @click="deleteMails([...selectedIds])">
          <n-icon :component="DeleteOutlineRound" />
        </button>
        <button v-else type="button" class="km-icon-btn" :title="t('refresh')" :aria-label="t('refresh')"
          @click="refresh">
          <n-icon :component="RefreshRound" />
        </button>
        <span class="km-tb__spacer" />
        <span class="km-tb__range">{{ t('range', { start: rangeStart, end: rangeEnd, total: count }) }}</span>
        <button type="button" class="km-icon-btn" :disabled="page <= 1" :title="t('newerPage')"
          :aria-label="t('newerPage')" @click="goToPage(page - 1)">
          <n-icon :component="ChevronLeftRound" />
        </button>
        <button type="button" class="km-icon-btn" :disabled="count <= page * pageSize" :title="t('olderPage')"
          :aria-label="t('olderPage')" @click="goToPage(page + 1)">
          <n-icon :component="ChevronRightRound" />
        </button>
      </div>
      <div class="km-list">
        <div v-for="mail in data" :key="mail.id" class="km-srow" :class="{ 'is-checked': selectedIds.includes(mail.id) }"
          data-testid="sent-row" @click="open(mail)">
          <n-checkbox v-if="enableUserDeleteEmail" :checked="selectedIds.includes(mail.id)" :aria-label="t('select')"
            @click.stop @update:checked="toggleCheck(mail)" />
          <div class="km-srow__to">
            <span v-if="showEMailFrom" class="km-srow__from">{{ mail.address }}</span>
            {{ t('toShort', { address: mail.to_mail || '' }) }}
          </div>
          <div class="km-srow__body">
            <span class="km-srow__subject">{{ mail.subject || t('noSubject') }}</span>
            <span v-if="mail.snippet && !isMobile" class="km-srow__snippet"> - {{ mail.snippet }}</span>
          </div>
          <span class="km-srow__time" :title="formatFullDate(mail.created_at, { utc: useUTCDate, locale })">
            {{ formatListDate(mail.created_at, { utc: useUTCDate, locale }) }}
          </span>
        </div>
        <div v-if="!data.length && !refreshing" class="km-empty">
          <n-icon :component="SendOutlined" :size="56" />
          <p>{{ t('emptySent') }}</p>
        </div>
      </div>
    </template>

    <div v-else class="km-sview">
      <div class="km-tb">
        <button type="button" class="km-icon-btn" :title="t('back')" :aria-label="t('back')" @click="curMail = null">
          <n-icon :component="ArrowBackRound" />
        </button>
        <button v-if="enableUserDeleteEmail" type="button" class="km-icon-btn" :title="t('delete')"
          :aria-label="t('delete')" @click="deleteMails([curMail.id])">
          <n-icon :component="DeleteOutlineRound" />
        </button>
        <button type="button" class="km-icon-btn" :class="{ 'is-on': showRaw }" :title="t('showOriginal')"
          :aria-label="t('showOriginal')" :aria-pressed="showRaw" @click="showRaw = !showRaw">
          <n-icon :component="CodeRound" />
        </button>
      </div>
      <div class="km-sview__scroll">
        <h2 class="km-sview__subject">{{ curMail.subject || t('noSubject') }}</h2>
        <div class="km-sview__meta">
          <div><b>{{ t('from') }}</b> {{ curMail.address }}</div>
          <div><b>{{ t('to') }}</b> {{ curMail.to_mail }}</div>
          <div>{{ formatFullDate(curMail.created_at, { utc: useUTCDate, locale }) }} · #{{ curMail.id }}</div>
        </div>
        <MailFrame :key="`${curMail.id}-${showRaw}`" :body="body" :show-images="alwaysShowImages"
          :title="curMail.subject" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.km-sent {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--km-surface);
  border-radius: var(--km-radius-lg);
}

.km-sent--fill {
  height: 100%;
  min-height: 0;
}

.km-tb {
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 48px;
  padding: 4px 8px 4px 12px;
  border-bottom: 1px solid var(--km-line-soft);
}

.km-tb__check {
  margin: 0 8px 0 6px;
}

.km-tb__spacer {
  flex: 1;
}

.km-tb__range {
  margin-right: 4px;
  color: var(--km-muted);
  font-size: 12px;
  white-space: nowrap;
}

.km-icon-btn.is-on {
  color: var(--km-accent);
}

.km-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.km-srow {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 40px;
  padding: 0 16px 0 18px;
  border-bottom: 1px solid var(--km-line-soft);
  background: var(--km-row-read);
  cursor: pointer;
}

.km-srow:hover {
  position: relative;
  z-index: 1;
  box-shadow: var(--km-row-shadow);
}

.km-srow.is-checked {
  background: var(--km-selected);
}

.km-srow__to {
  flex: 0 0 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-srow__from {
  margin-right: 6px;
  color: var(--km-faint);
}

.km-srow__body {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-srow__snippet {
  color: var(--km-muted);
}

.km-srow__time {
  flex: 0 0 auto;
  color: var(--km-muted);
  font-size: 12px;
}

.km-sview {
  display: flex;
  flex-direction: column;
  min-height: 0;
  height: 100%;
}

.km-sview__scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px 24px 32px;
}

.km-sview__subject {
  margin: 4px 0 12px;
  font-size: 22px;
  font-weight: 400;
}

.km-sview__meta {
  margin-bottom: 16px;
  color: var(--km-muted);
  font-size: 13px;
  line-height: 1.6;
}

.km-sview__meta b {
  color: var(--km-text);
  font-weight: 500;
}

.km-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 64px 16px;
  color: var(--km-faint);
}

.km-empty p {
  margin: 0;
}

@media (max-width: 767px) {
  .km-sent {
    border-radius: 0;
  }

  .km-srow {
    height: 56px;
    padding: 0 12px;
  }

  .km-srow__to {
    flex-basis: 40%;
  }

  .km-sview__scroll {
    padding: 12px;
  }
}
</style>
