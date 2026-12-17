<script setup>
import { computed, ref, watch } from 'vue'
import {
  ArrowBackRound, DeleteOutlineRound, MarkEmailUnreadOutlined, DraftsOutlined, FileDownloadOutlined,
  PrintOutlined, OpenInNewRound, ChevronLeftRound, ChevronRightRound, StarRound, StarBorderRound,
  ReplyRound, ForwardRound, SubjectRound, CodeRound, AttachFileRound, ImageOutlined, MoreVertRound,
} from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { parseSender, formatFullDate, avatarLetter, avatarColor } from '../../utils/mail-format'
import { prepareMailBody, buildMailDocument, buildPrintHeader, textToHtml, isHtmlBody } from '../../utils/mail-document'
import { getCachedCode } from '../../utils/extract-code'
import MailFrame from './MailFrame.vue'
import CodeChip from './CodeChip.vue'
import AiExtractInfo from '../AiExtractInfo.vue'

const props = defineProps({
  mail: { type: Object, required: true },
  unread: { type: Boolean, default: false },
  starred: { type: Boolean, default: false },
  position: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  canNewer: { type: Boolean, default: false },
  canOlder: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
  canToggleRead: { type: Boolean, default: true },
  showBack: { type: Boolean, default: true },
  showReply: { type: Boolean, default: false },
  showSaveS3: { type: Boolean, default: false },
  showTo: { type: Boolean, default: true },
  mobile: { type: Boolean, default: false },
  // async (filename, blob) => void; set when attachments can be saved to storage
  saveAttachment: { type: Function, default: null },
})
const emit = defineEmits(['back', 'delete', 'toggle-read', 'toggle-star', 'newer', 'older', 'reply', 'forward'])

const { t, locale } = useScopedI18n('components.MailView')
const { useUTCDate, alwaysShowImages, preferShowTextMail } = useGlobalState()

const frame = ref(null)
const showImagesForThis = ref(false)
const plainText = ref(preferShowTextMail.value)
const attachmentBusy = ref('')

// Per-email consent: resets when another email opens.
watch(() => props.mail.id, () => {
  showImagesForThis.value = false
  plainText.value = preferShowTextMail.value
})

const showImages = computed(() => alwaysShowImages.value || showImagesForThis.value)
const sender = computed(() => parseSender(props.mail.source))
const fullDate = computed(() => formatFullDate(props.mail.created_at, { utc: useUTCDate.value, locale: locale.value }))
const subject = computed(() => props.mail.subject || t('noSubject'))
const hasHtml = computed(() => isHtmlBody(props.mail))

const prepared = computed(() => {
  if (plainText.value && hasHtml.value) {
    return { body: textToHtml(props.mail.text || ''), blocked: 0 }
  }
  return prepareMailBody(props.mail, { showImages: showImages.value })
})

const ruleFound = computed(() => getCachedCode(props.mail))

const printableDocument = () => buildMailDocument(prepared.value.body, {
  showImages: showImages.value,
  title: subject.value,
  header: buildPrintHeader({
    subject: subject.value,
    from: props.mail.source,
    to: props.mail.address,
    date: fullDate.value,
  }),
})

const openBlob = (content, type) => {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const win = window.open(url, '_blank', 'noopener')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return win
}

const download = () => {
  const url = URL.createObjectURL(new Blob([props.mail.raw || ''], { type: 'message/rfc822' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${props.mail.id}.eml`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

const showOriginal = () => openBlob(props.mail.raw || '', 'text/plain;charset=utf-8')

const openInNewWindow = () => openBlob(printableDocument(), 'text/html;charset=utf-8')

// Print through a hidden sandboxed frame holding the header and body.
const print = () => {
  const iframe = document.createElement('iframe')
  iframe.setAttribute('sandbox', 'allow-same-origin allow-modals')
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  iframe.srcdoc = printableDocument()
  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      setTimeout(() => iframe.remove(), 1000)
    }
  }
  document.body.appendChild(iframe)
}

const saveToS3 = async (attachment) => {
  attachmentBusy.value = attachment.id
  try {
    await props.saveAttachment?.(attachment.filename, attachment.blob)
  } finally {
    attachmentBusy.value = ''
  }
}

const moreOptions = computed(() => [
  hasHtml.value ? { key: 'plain', label: plainText.value ? t('showFormatted') : t('showPlainText') } : null,
  { key: 'original', label: t('showOriginal') },
  { key: 'download', label: t('download') },
  { key: 'print', label: t('print') },
  { key: 'window', label: t('openInNewWindow') },
].filter(Boolean))

const onMore = (key) => {
  if (key === 'plain') plainText.value = !plainText.value
  else if (key === 'original') showOriginal()
  else if (key === 'download') download()
  else if (key === 'print') print()
  else if (key === 'window') openInNewWindow()
}

defineExpose({ print })
</script>

<template>
  <div class="km-view" data-testid="mail-view">
    <div class="km-view__bar">
      <button v-if="showBack" type="button" class="km-icon-btn" :title="t('back')" :aria-label="t('back')"
        data-testid="mail-back" @click="emit('back')">
        <n-icon :component="ArrowBackRound" />
      </button>
      <button v-if="canDelete" type="button" class="km-icon-btn" :title="t('delete')" :aria-label="t('delete')"
        data-testid="mail-delete" @click="emit('delete')">
        <n-icon :component="DeleteOutlineRound" />
      </button>
      <button v-if="canToggleRead" type="button" class="km-icon-btn" :title="unread ? t('markRead') : t('markUnread')"
        :aria-label="unread ? t('markRead') : t('markUnread')" data-testid="mail-toggle-read" @click="emit('toggle-read')">
        <n-icon :component="unread ? DraftsOutlined : MarkEmailUnreadOutlined" />
      </button>
      <template v-if="!mobile">
        <span class="km-view__sep" />
        <button type="button" class="km-icon-btn" :title="t('download')" :aria-label="t('download')" @click="download">
          <n-icon :component="FileDownloadOutlined" />
        </button>
        <button type="button" class="km-icon-btn" :title="t('showOriginal')" :aria-label="t('showOriginal')"
          @click="showOriginal">
          <n-icon :component="CodeRound" />
        </button>
        <button type="button" class="km-icon-btn" :title="t('print')" :aria-label="t('print')" @click="print">
          <n-icon :component="PrintOutlined" />
        </button>
        <button type="button" class="km-icon-btn" :title="t('openInNewWindow')" :aria-label="t('openInNewWindow')"
          @click="openInNewWindow">
          <n-icon :component="OpenInNewRound" />
        </button>
        <button v-if="hasHtml" type="button" class="km-icon-btn" :class="{ 'is-on': plainText }"
          :title="plainText ? t('showFormatted') : t('showPlainText')" :aria-pressed="plainText"
          @click="plainText = !plainText">
          <n-icon :component="SubjectRound" />
        </button>
      </template>
      <n-dropdown v-else :options="moreOptions" trigger="click" placement="bottom-end" @select="onMore">
        <button type="button" class="km-icon-btn" :title="t('more')" :aria-label="t('more')">
          <n-icon :component="MoreVertRound" />
        </button>
      </n-dropdown>
      <span class="km-view__spacer" />
      <span v-if="total > 0 && !mobile" class="km-view__pos">{{ t('position', { n: position, total }) }}</span>
      <button type="button" class="km-icon-btn" :disabled="!canNewer" :title="t('newer')" :aria-label="t('newer')"
        @click="emit('newer')">
        <n-icon :component="ChevronLeftRound" />
      </button>
      <button type="button" class="km-icon-btn" :disabled="!canOlder" :title="t('older')" :aria-label="t('older')"
        @click="emit('older')">
        <n-icon :component="ChevronRightRound" />
      </button>
    </div>

    <div class="km-view__scroll">
      <div class="km-view__head">
        <h2 class="km-view__subject" data-testid="mail-subject">{{ subject }}</h2>
        <button type="button" class="km-icon-btn km-view__star" :class="{ 'is-on': starred }"
          :title="starred ? t('unstar') : t('star')" :aria-label="starred ? t('unstar') : t('star')"
          @click="emit('toggle-star')">
          <n-icon :component="starred ? StarRound : StarBorderRound" />
        </button>
      </div>

      <div v-if="ruleFound" class="km-view__chip">
        <CodeChip :mail="mail" />
      </div>
      <AiExtractInfo v-else-if="mail.metadata" :metadata="mail.metadata" class="km-view__ai" />

      <div class="km-view__sender">
        <span class="km-view__avatar" :style="{ background: avatarColor(sender.address) }">{{ avatarLetter(sender.name) }}</span>
        <div class="km-view__who">
          <div class="km-view__from">
            <b>{{ sender.name }}</b>
            <span v-if="sender.address && sender.address !== sender.name" class="km-view__addr">&lt;{{ sender.address }}&gt;</span>
          </div>
          <div v-if="showTo" class="km-view__to">{{ t('to', { address: mail.address }) }}</div>
        </div>
        <div class="km-view__date">
          <span>{{ fullDate }}</span>
          <span class="km-view__id">#{{ mail.id }}</span>
        </div>
      </div>

      <div v-if="prepared.blocked && !showImages" class="km-view__images" data-testid="images-hidden">
        <n-icon :component="ImageOutlined" />
        <span>{{ t('imagesHidden') }}</span>
        <button type="button" class="km-link" data-testid="show-images" @click="showImagesForThis = true">
          {{ t('showImages') }}
        </button>
      </div>

      <MailFrame ref="frame" :key="`${mail.id}-${showImages}-${plainText}`" :body="prepared.body" :show-images="showImages"
        :title="subject" />

      <div v-if="mail.attachments?.length" class="km-view__files">
        <div class="km-view__files-title">
          <n-icon :component="AttachFileRound" />
          {{ t('attachments', { n: mail.attachments.length }) }}
        </div>
        <div class="km-view__file-list">
          <div v-for="file in mail.attachments" :key="file.id" class="km-file">
            <a class="km-file__name" :href="file.url" :download="file.filename" :title="t('downloadFile')">
              {{ file.filename || t('unnamedFile') }}
            </a>
            <span class="km-file__size">{{ file.size }}</span>
            <button v-if="showSaveS3 && saveAttachment" type="button" class="km-link" :disabled="attachmentBusy === file.id"
              @click="saveToS3(file)">{{ t('saveToStorage') }}</button>
          </div>
        </div>
      </div>

      <div v-if="showReply" class="km-view__reply">
        <n-button secondary @click="emit('reply')">
          <template #icon><n-icon :component="ReplyRound" /></template>
          {{ t('reply') }}
        </n-button>
        <n-button secondary @click="emit('forward')">
          <template #icon><n-icon :component="ForwardRound" /></template>
          {{ t('forward') }}
        </n-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.km-view {
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 100%;
}

.km-view__bar {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 48px;
  padding: 4px 12px;
  border-bottom: 1px solid var(--km-line-soft);
}

.km-view__sep {
  width: 1px;
  height: 20px;
  margin: 0 8px;
  background: var(--km-line);
}

.km-view__spacer {
  flex: 1;
}

.km-view__pos {
  margin-right: 8px;
  color: var(--km-muted);
  font-size: 12px;
  white-space: nowrap;
}

.km-icon-btn.is-on {
  color: var(--km-accent);
}

.km-view__scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px 24px 32px 24px;
}

.km-view__head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.km-view__subject {
  flex: 1;
  margin: 4px 0 8px 52px;
  font-size: 22px;
  line-height: 28px;
  font-weight: 400;
  overflow-wrap: anywhere;
}

.km-view__star {
  color: var(--km-faint);
}

.km-view__star.is-on {
  color: var(--km-star);
}

.km-view__chip,
.km-view__ai {
  margin: 0 0 12px 52px;
}

.km-view__sender {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  margin: 8px 0 16px;
}

.km-view__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: #fff;
  font-size: 18px;
}

.km-view__who {
  flex: 1;
  min-width: 0;
}

.km-view__from {
  overflow-wrap: anywhere;
}

.km-view__from b {
  font-weight: 700;
}

.km-view__addr,
.km-view__to,
.km-view__date {
  color: var(--km-muted);
  font-size: 12px;
}

.km-view__addr {
  margin-left: 4px;
}

.km-view__date {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  flex: 0 0 auto;
  white-space: nowrap;
}

.km-view__id {
  color: var(--km-faint);
}

.km-view__images {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 0 0 12px 52px;
  padding: 8px 12px;
  border-radius: var(--km-radius-md);
  background: var(--km-row-read);
  color: var(--km-muted);
  font-size: 13px;
}

.km-link {
  padding: 0;
  border: 0;
  background: none;
  color: var(--km-accent);
  font: 500 13px var(--km-font-body);
  cursor: pointer;
}

.km-link:hover {
  text-decoration: underline;
}

.km-view__scroll > :deep(.km-frame) {
  margin-left: 52px;
}

.km-view__files {
  margin: 24px 0 0 52px;
  padding-top: 16px;
  border-top: 1px solid var(--km-line-soft);
}

.km-view__files-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
  color: var(--km-muted);
  font-weight: 500;
}

.km-view__file-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.km-file {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 180px;
  padding: 10px 12px;
  border: 1px solid var(--km-line);
  border-radius: var(--km-radius-md);
}

.km-file__name {
  overflow: hidden;
  color: var(--km-text);
  font-weight: 500;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-file__name:hover {
  text-decoration: underline;
}

.km-file__size {
  color: var(--km-faint);
  font-size: 12px;
}

.km-file .km-link {
  align-self: flex-start;
}

.km-view__reply {
  display: flex;
  gap: 12px;
  margin: 24px 0 0 52px;
}

@media (max-width: 767px) {
  .km-view__scroll {
    padding: 12px 12px 88px;
  }

  .km-view__subject,
  .km-view__chip,
  .km-view__ai,
  .km-view__images,
  .km-view__files,
  .km-view__reply,
  .km-view__scroll > :deep(.km-frame) {
    margin-left: 0;
  }

  .km-view__subject {
    font-size: 20px;
  }

  .km-view__date {
    font-size: 11px;
  }
}
</style>
