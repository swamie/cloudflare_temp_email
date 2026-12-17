<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import { useDialog, useMessage } from 'naive-ui'
import {
  RefreshRound, ArrowDropDownRound, DeleteOutlineRound, DraftsOutlined, MarkEmailUnreadOutlined,
  ChevronLeftRound, ChevronRightRound, FileDownloadOutlined, MoreVertRound, StarBorderRound, InboxRound,
  SearchRound, CloseRound,
} from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../store'
import { useIsMobile } from '../utils/composables'
import { processItem } from '../utils/email-parser'
import { buildReplyModel, buildForwardModel } from '../utils/mail-actions'
import { useMailLocalState } from '../utils/mail-local-state'
import { useSnackbar } from '../utils/snackbar'
import { getCachedCode } from '../utils/extract-code'
import { copyFound } from './mail/copy-found'
import { mailPlainText } from '../utils/mail-format'
import MailRow from './mail/MailRow.vue'
import MailView from './mail/MailView.vue'

const props = defineProps({
  enableUserDeleteEmail: { type: Boolean, default: false },
  // show the recipient address on rows and in the open email (admin, account views)
  showEMailTo: { type: Boolean, default: true },
  fetchMailData: { type: Function, required: true },
  deleteMail: { type: Function, default: () => { } },
  showReply: { type: Boolean, default: false },
  showSaveS3: { type: Boolean, default: false },
  saveToS3: { type: Function, default: () => { } },
  // own search box in the toolbar (admin and account views; the inbox uses the top bar)
  showFilterInput: { type: Boolean, default: false },
  enableMailReadStatus: { type: Boolean, default: false },
  updateMailReadStatus: { type: Function, default: () => { } },
  // text from the top bar's "Search mail"
  searchQuery: { type: String, default: '' },
  // keyboard shortcuts (only the main inbox turns them on)
  enableShortcuts: { type: Boolean, default: false },
  // fill the parent's height and scroll inside (main inbox)
  fill: { type: Boolean, default: false },
  // open the first email right away (used for ?mail_id= links)
  openFirst: { type: Boolean, default: false },
})
const emit = defineEmits(['reply', 'forward'])

const { t } = useScopedI18n('components.MailBox')
const { t: codeT } = useScopedI18n('components.CodeChip')
const message = useMessage()
const dialog = useDialog()
const snackbar = useSnackbar()
const isMobile = useIsMobile()
const local = useMailLocalState()
const {
  loading, sendMailModel, autoRefresh, configAutoRefreshInterval, mailPageSize, readingPane,
  keyboardShortcuts, showShortcutHelp,
} = useGlobalState()

const rawData = ref([])
const count = ref(0)
const page = ref(1)
const curMail = ref(null)
const selectedIds = ref([])
const focusIndex = ref(-1)
const ownFilter = ref('')
const refreshing = ref(false)

const pageSize = computed(() => {
  const size = Number(mailPageSize.value)
  return [20, 50, 100].includes(size) ? size : 20
})

// ---------- read / star state ----------
const isUnread = (mail) => props.enableMailReadStatus ? mail.is_unread === 1 : local.isLocallyUnread(mail)
const isStarred = (mail) => local.isStarred(mail)

const setRead = async (mail, read) => {
  if (!props.enableMailReadStatus) {
    local.setLocallyRead(mail, read)
    return
  }
  const previous = mail.is_unread
  mail.is_unread = read ? 0 : 1
  try {
    await props.updateMailReadStatus(mail.id, !read)
  } catch (error) {
    mail.is_unread = previous
    message.error(error.message || 'error')
  }
}

const toggleStar = (mail) => local.setStarred(mail, !isStarred(mail))

// ---------- list data ----------
const searchText = computed(() => `${props.searchQuery || ''} ${ownFilter.value || ''}`.trim().toLowerCase())

const data = computed(() => {
  const keyword = searchText.value
  if (!keyword) return rawData.value
  return rawData.value.filter((mail) => [mail.subject, mail.source, mailPlainText(mail), mail.address]
    .some((field) => String(field || '').toLowerCase().includes(keyword)))
})

const selectedSet = computed(() => new Set(selectedIds.value))
const selectedMails = computed(() => data.value.filter((mail) => selectedSet.value.has(mail.id)))
const allChecked = computed(() => data.value.length > 0 && selectedMails.value.length === data.value.length)
const someChecked = computed(() => selectedMails.value.length > 0 && !allChecked.value)

const rangeStart = computed(() => count.value === 0 ? 0 : (page.value - 1) * pageSize.value + 1)
const rangeEnd = computed(() => Math.min(count.value, (page.value - 1) * pageSize.value + rawData.value.length))
const canPrevPage = computed(() => page.value > 1)
const canNextPage = computed(() => count.value > page.value * pageSize.value)

const refresh = async ({ silent = false } = {}) => {
  if (refreshing.value) return
  refreshing.value = true
  try {
    const result = await props.fetchMailData(pageSize.value, (page.value - 1) * pageSize.value)
    const results = result?.results || []
    if (!silent) loading.value = true
    const previous = new Map(rawData.value.map((mail) => [mail.id, mail]))
    rawData.value = await Promise.all(results.map(async (item) => {
      const old = previous.get(item.id)
      if (old) {
        // keep the parsed copy so an open email does not flicker
        if (item.is_unread !== undefined) old.is_unread = item.is_unread
        return old
      }
      return await processItem(item)
    }))
    if (typeof result?.count === 'number' && (result.count > 0 || page.value === 1)) {
      count.value = result.count
    }
    const ids = new Set(rawData.value.map((mail) => mail.id))
    selectedIds.value = selectedIds.value.filter((id) => ids.has(id))
    if (curMail.value && !ids.has(curMail.value.id) && !silent) curMail.value = null
    if (focusIndex.value >= data.value.length) focusIndex.value = data.value.length - 1
    if (props.openFirst && !curMail.value && data.value.length > 0) openMail(data.value[0])
  } catch (error) {
    message.error(error.message || 'error')
    console.error(error)
  } finally {
    refreshing.value = false
    loading.value = false
  }
}

const goToPage = async (next) => {
  page.value = next
  curMail.value = null
  focusIndex.value = -1
  await refresh()
}

const refreshClick = async () => {
  await refresh()
}

// ---------- open / navigate ----------
const openMail = (mail) => {
  if (!mail) return
  curMail.value = mail
  const index = data.value.findIndex((m) => m.id === mail.id)
  if (index >= 0) focusIndex.value = index
  if (isUnread(mail)) setRead(mail, true)
}

const closeMail = () => {
  curMail.value = null
}

const curIndex = computed(() => curMail.value ? data.value.findIndex((m) => m.id === curMail.value.id) : -1)
const position = computed(() => curIndex.value < 0 ? 0 : (page.value - 1) * pageSize.value + curIndex.value + 1)
const canNewer = computed(() => !!curMail.value && (curIndex.value > 0 || page.value > 1))
const canOlder = computed(() => !!curMail.value && (curIndex.value < data.value.length - 1 || canNextPage.value))

// The list is newest first: "newer" is up, "older" is down.
const openNewer = async () => {
  if (!canNewer.value) return
  if (curIndex.value > 0) return openMail(data.value[curIndex.value - 1])
  page.value--
  await refresh()
  openMail(data.value[data.value.length - 1])
}

const openOlder = async () => {
  if (!canOlder.value) return
  if (curIndex.value < data.value.length - 1) return openMail(data.value[curIndex.value + 1])
  page.value++
  await refresh()
  openMail(data.value[0])
}

// ---------- selection ----------
const toggleCheck = (mail) => {
  const ids = selectedIds.value
  const i = ids.indexOf(mail.id)
  if (i >= 0) ids.splice(i, 1)
  else ids.push(mail.id)
}

const selectBy = (key) => {
  const pick = {
    all: () => true,
    none: () => false,
    read: (m) => !isUnread(m),
    unread: (m) => isUnread(m),
    starred: (m) => isStarred(m),
    unstarred: (m) => !isStarred(m),
  }[key]
  if (!pick) return
  selectedIds.value = data.value.filter(pick).map((m) => m.id)
}

const selectOptions = computed(() => ['all', 'none', 'read', 'unread', 'starred', 'unstarred']
  .map((key) => ({ key, label: t(`select_${key}`) })))

const onSelectAllClick = () => selectBy(allChecked.value || someChecked.value ? 'none' : 'all')

// ---------- actions ----------
const removeLocally = (ids) => {
  const gone = new Set(ids)
  rawData.value = rawData.value.filter((mail) => !gone.has(mail.id))
  selectedIds.value = selectedIds.value.filter((id) => !gone.has(id))
  count.value = Math.max(0, count.value - ids.length)
}

const deleteMails = async (mails) => {
  if (!mails.length) return
  let done = 0
  loading.value = true
  try {
    for (const mail of mails) {
      await props.deleteMail(mail.id)
      local.forget(mail)
      done++
      if (mails.length > 1) snackbar.show(t('deleting', { done, total: mails.length }))
    }
  } catch (error) {
    message.error(error.message || 'error')
  } finally {
    loading.value = false
  }
  const deletedIds = mails.slice(0, done).map((m) => m.id)
  const wasOpen = curMail.value && deletedIds.includes(curMail.value.id)
  const nextIndex = curIndex.value
  removeLocally(deletedIds)
  if (done > 0) snackbar.show(done === 1 ? t('deletedOne') : t('deletedMany', { n: done }))
  if (wasOpen) {
    // like webmail: go to the next email, or back to the list
    const next = data.value[nextIndex] || data.value[nextIndex - 1]
    if (readingPane.value === 'right' && !isMobile.value && next) openMail(next)
    else curMail.value = null
  }
  if (rawData.value.length === 0 && page.value > 1) page.value--
  await refresh({ silent: true })
}

const confirmDelete = (mails) => {
  if (!mails.length || !props.enableUserDeleteEmail) return
  dialog.warning({
    title: mails.length === 1 ? t('deleteOneTitle') : t('deleteManyTitle', { n: mails.length }),
    content: t('deleteBody'),
    positiveText: t('deleteForever'),
    negativeText: t('cancel'),
    onPositiveClick: () => { deleteMails(mails) },
  })
}

const markMails = async (mails, read) => {
  for (const mail of mails) {
    if (isUnread(mail) === read) await setRead(mail, read)
  }
  if (mails.length > 1 || selectedMails.value.length) {
    snackbar.show(read ? t('markedRead', { n: mails.length }) : t('markedUnread', { n: mails.length }))
  }
}

const starMails = (mails) => {
  const turnOn = mails.some((m) => !isStarred(m))
  mails.forEach((m) => local.setStarred(m, turnOn))
}

const downloadMails = async (mails) => {
  if (!mails.length) return
  loading.value = true
  try {
    const { default: JSZip } = await import('jszip')
    const zip = new JSZip()
    for (const mail of mails) zip.file(`${mail.id}.eml`, mail.raw || '')
    const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `mails-${new Date().toISOString().replace(/:/g, '-')}.zip`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  } catch (error) {
    message.error(error.message || 'error')
  } finally {
    loading.value = false
  }
}

const moreOptions = computed(() => [
  { key: 'markAllRead', label: t('markAllRead'), disabled: !data.value.some(isUnread) },
])

const onMore = (key) => {
  if (key === 'markAllRead') markMails(data.value.filter(isUnread), true)
}

const toggleReadOfCurrent = async () => {
  if (!curMail.value) return
  const mail = curMail.value
  const read = isUnread(mail)
  await setRead(mail, read)
  if (!read) {
    // marking an open email unread returns to the list, like webmail does
    if (readingPane.value !== 'right' || isMobile.value) curMail.value = null
    snackbar.show(t('markedUnread', { n: 1 }))
  }
}

const replyMail = () => {
  Object.assign(sendMailModel.value, buildReplyModel(curMail.value, t('reply')))
  emit('reply', curMail.value)
}

const forwardMail = () => {
  Object.assign(sendMailModel.value, buildForwardModel(curMail.value, t('forward')))
  emit('forward', curMail.value)
}

const saveAttachment = async (filename, blob) => {
  await props.saveToS3(curMail.value.id, filename, blob)
}

// ---------- auto refresh ----------
let timer = null
const setupAutoRefresh = () => {
  clearInterval(timer)
  timer = null
  if (!autoRefresh.value) return
  const seconds = Math.max(15, Number(configAutoRefreshInterval.value) || 60)
  timer = setInterval(() => {
    if (loading.value || refreshing.value || page.value !== 1) return
    refresh({ silent: true })
  }, seconds * 1000)
}
watch([autoRefresh, configAutoRefreshInterval], setupAutoRefresh, { immediate: true })

watch(pageSize, () => goToPage(1))
watch(searchText, () => { focusIndex.value = data.value.length ? 0 : -1 })

// ---------- keyboard shortcuts ----------
const isTyping = (target) => {
  if (!target || !(target instanceof Element)) return false
  if (target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) return true
  return false
}

const focusedMail = () => data.value[focusIndex.value] || null
const targetMails = () => {
  if (curMail.value) return [curMail.value]
  if (selectedMails.value.length) return selectedMails.value
  const focused = focusedMail()
  return focused ? [focused] : []
}

const moveFocus = (delta) => {
  if (!data.value.length) return
  const next = Math.min(data.value.length - 1, Math.max(0, (focusIndex.value < 0 ? -delta : focusIndex.value) + delta))
  focusIndex.value = next
  nextTick(() => document.querySelector('.km-list [data-focused="true"]')?.scrollIntoView({ block: 'nearest' }))
}

const viewIsOpen = computed(() => !!curMail.value && (readingPane.value !== 'right' || isMobile.value))

const onKeydown = (event) => {
  if (!props.enableShortcuts || !keyboardShortcuts.value) return
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
  if (isTyping(event.target)) return
  if (document.querySelector('.n-modal-container .n-modal, .n-dialog')) return
  const key = event.key
  const handled = () => event.preventDefault()

  switch (key) {
    case 'j':
      handled()
      if (viewIsOpen.value) openOlder()
      else {
        moveFocus(1)
        if (curMail.value) openMail(focusedMail())
      }
      break
    case 'k':
      handled()
      if (viewIsOpen.value) openNewer()
      else {
        moveFocus(-1)
        if (curMail.value) openMail(focusedMail())
      }
      break
    case 'o':
    case 'Enter':
      if (!viewIsOpen.value && focusedMail()) {
        handled()
        openMail(focusedMail())
      }
      break
    case 'u':
      if (curMail.value) {
        handled()
        closeMail()
      }
      break
    case '#':
      handled()
      confirmDelete(targetMails())
      break
    case 'x':
      if (focusedMail()) {
        handled()
        toggleCheck(focusedMail())
      }
      break
    case 's':
      handled()
      starMails(curMail.value ? [curMail.value] : (focusedMail() ? [focusedMail()] : []))
      break
    case 'U':
      handled()
      if (curMail.value) toggleReadOfCurrent()
      else markMails(targetMails(), false)
      break
    case 'I':
      handled()
      markMails(targetMails(), true)
      break
    case 'c': {
      const mail = curMail.value || focusedMail()
      if (mail) {
        handled()
        copyFound(getCachedCode(mail), codeT)
      }
      break
    }
    case '/': {
      const search = document.getElementById('km-search')
      if (search) {
        handled()
        search.focus()
      }
      break
    }
    case '?':
      handled()
      showShortcutHelp.value = true
      break
  }
}

onMounted(async () => {
  window.addEventListener('keydown', onKeydown)
  await refresh()
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeydown)
  clearInterval(timer)
})

defineExpose({ refresh })
</script>

<template>
  <div class="km-box" :class="{ 'km-box--fill': fill, 'km-box--split': readingPane === 'right' && !isMobile }">
    <!-- list column -->
    <div v-show="!viewIsOpen" class="km-box__list">
      <div class="km-tb" role="toolbar" :aria-label="t('toolbar')">
        <div class="km-tb__select">
          <n-checkbox :checked="allChecked" :indeterminate="someChecked" :aria-label="t('selectAll')"
            data-testid="select-all" @update:checked="onSelectAllClick" />
          <n-dropdown :options="selectOptions" trigger="click" @select="selectBy">
            <button type="button" class="km-icon-btn km-icon-btn--sm km-tb__caret" :title="t('selectBy')"
              :aria-label="t('selectBy')">
              <n-icon :component="ArrowDropDownRound" />
            </button>
          </n-dropdown>
        </div>
        <template v-if="selectedMails.length === 0">
          <button type="button" class="km-icon-btn" :class="{ 'is-spinning': refreshing }" :title="t('refresh')"
            :aria-label="t('refresh')" data-testid="refresh" @click="refreshClick">
            <n-icon :component="RefreshRound" />
          </button>
          <n-dropdown :options="moreOptions" trigger="click" @select="onMore">
            <button type="button" class="km-icon-btn" :title="t('more')" :aria-label="t('more')">
              <n-icon :component="MoreVertRound" />
            </button>
          </n-dropdown>
        </template>
        <template v-else>
          <button v-if="enableUserDeleteEmail" type="button" class="km-icon-btn" :title="t('delete')"
            :aria-label="t('delete')" data-testid="bulk-delete" @click="confirmDelete(selectedMails)">
            <n-icon :component="DeleteOutlineRound" />
          </button>
          <button type="button" class="km-icon-btn" :title="t('markRead')" :aria-label="t('markRead')"
            @click="markMails(selectedMails, true)">
            <n-icon :component="DraftsOutlined" />
          </button>
          <button type="button" class="km-icon-btn" :title="t('markUnread')" :aria-label="t('markUnread')"
            @click="markMails(selectedMails, false)">
            <n-icon :component="MarkEmailUnreadOutlined" />
          </button>
          <button type="button" class="km-icon-btn" :title="t('star')" :aria-label="t('star')"
            @click="starMails(selectedMails)">
            <n-icon :component="StarBorderRound" />
          </button>
          <button type="button" class="km-icon-btn" :title="t('download')" :aria-label="t('download')"
            data-testid="bulk-download" @click="downloadMails(selectedMails)">
            <n-icon :component="FileDownloadOutlined" />
          </button>
          <span class="km-tb__count">{{ t('selectedCount', { n: selectedMails.length }) }}</span>
        </template>
        <div v-if="showFilterInput" class="km-tb__search">
          <n-icon :component="SearchRound" />
          <input v-model="ownFilter" type="search" :placeholder="t('searchPage')" :aria-label="t('searchPage')" />
          <button v-if="ownFilter" type="button" class="km-icon-btn km-icon-btn--sm" :aria-label="t('clearSearch')"
            @click="ownFilter = ''">
            <n-icon :component="CloseRound" />
          </button>
        </div>
        <span class="km-tb__spacer" />
        <span class="km-tb__range" data-testid="page-range">
          {{ t('range', { start: rangeStart, end: rangeEnd, total: count }) }}
        </span>
        <button type="button" class="km-icon-btn" :disabled="!canPrevPage" :title="t('newerPage')"
          :aria-label="t('newerPage')" data-testid="page-prev" @click="goToPage(page - 1)">
          <n-icon :component="ChevronLeftRound" />
        </button>
        <button type="button" class="km-icon-btn" :disabled="!canNextPage" :title="t('olderPage')"
          :aria-label="t('olderPage')" data-testid="page-next" @click="goToPage(page + 1)">
          <n-icon :component="ChevronRightRound" />
        </button>
      </div>

      <div class="km-list" role="grid" :aria-label="t('list')">
        <template v-if="data.length">
          <MailRow v-for="(mail, index) in data" :key="mail.id" :mail="mail" :unread="isUnread(mail)"
            :starred="isStarred(mail)" :checked="selectedSet.has(mail.id)" :focused="index === focusIndex"
            :data-focused="index === focusIndex" :active="curMail?.id === mail.id" :mobile="isMobile || readingPane === 'right'"
            :show-to="showEMailTo" :can-delete="enableUserDeleteEmail" @open="openMail(mail)"
            @toggle-check="toggleCheck(mail)" @toggle-star="toggleStar(mail)" @delete="confirmDelete([mail])"
            @toggle-read="setRead(mail, isUnread(mail))" />
        </template>
        <div v-else-if="!refreshing" class="km-empty" data-testid="empty-list">
          <n-icon :component="InboxRound" :size="56" />
          <p>{{ searchText ? t('noMatches') : t('emptyInbox') }}</p>
        </div>
      </div>
    </div>

    <!-- open email -->
    <div v-if="curMail" class="km-box__view">
      <MailView :mail="curMail" :unread="isUnread(curMail)" :starred="isStarred(curMail)" :position="position"
        :total="count" :can-newer="canNewer" :can-older="canOlder" :can-delete="enableUserDeleteEmail"
        :show-back="viewIsOpen" :show-reply="showReply" :show-save-s3="showSaveS3" :save-attachment="saveAttachment"
        :show-to="showEMailTo" :mobile="isMobile" @back="closeMail" @delete="confirmDelete([curMail])"
        @toggle-read="toggleReadOfCurrent" @toggle-star="toggleStar(curMail)" @newer="openNewer" @older="openOlder"
        @reply="replyMail" @forward="forwardMail" />
    </div>
    <div v-else-if="readingPane === 'right' && !isMobile" class="km-box__view km-box__view--empty">
      <p>{{ t('noneSelected') }}</p>
    </div>
  </div>
</template>

<style scoped>
.km-box {
  display: flex;
  min-width: 0;
  background: var(--km-surface);
  border-radius: var(--km-radius-lg);
}

.km-box--fill {
  height: 100%;
  min-height: 0;
}

.km-box__list {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.km-box__view {
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
}

.km-box--split .km-box__list {
  flex: 0 0 45%;
  max-width: 45%;
  border-right: 1px solid var(--km-line-soft);
}

.km-box--split .km-box__view {
  flex: 1 1 55%;
}

.km-box__view--empty {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--km-faint);
}

.km-tb {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 2px;
  min-height: 48px;
  padding: 4px 8px 4px 12px;
  background: var(--km-surface);
  border-radius: var(--km-radius-lg) var(--km-radius-lg) 0 0;
}

.km-tb__select {
  display: flex;
  align-items: center;
  margin-right: 4px;
  padding-left: 6px;
  border-radius: var(--km-radius-sm);
}

.km-tb__select:hover {
  background: var(--km-hover);
}

.km-tb__caret {
  width: 20px;
  border-radius: var(--km-radius-sm);
}

.km-tb__count {
  margin-left: 8px;
  color: var(--km-muted);
  font-size: 13px;
}

.km-tb__spacer {
  flex: 1;
}

.km-tb__range {
  margin-right: 4px;
  color: var(--km-muted);
  font-size: 12px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.km-tb__search {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 1 280px;
  height: 36px;
  margin-left: 8px;
  padding: 0 4px 0 12px;
  border-radius: var(--km-radius-pill);
  background: var(--km-field);
  color: var(--km-muted);
}

.km-tb__search input {
  flex: 1;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--km-text);
  font: inherit;
}

.is-spinning .n-icon {
  animation: km-spin 0.8s linear infinite;
}

@keyframes km-spin {
  to {
    transform: rotate(360deg);
  }
}

.km-list {
  flex: 1;
  min-height: 0;
  overflow: auto;
  border-top: 1px solid var(--km-line-soft);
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
  font-size: 15px;
}

@media (max-width: 767px) {
  .km-box {
    border-radius: 0;
  }

  .km-tb {
    padding: 4px 4px 4px 8px;
    border-radius: 0;
  }

  .km-tb__range {
    font-size: 11px;
  }

  .km-tb__search {
    flex-basis: 160px;
  }
}
</style>
