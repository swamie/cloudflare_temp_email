<script setup>
import { computed } from 'vue'
import { StarRound, StarBorderRound, DeleteOutlineRound, MarkEmailUnreadOutlined, DraftsOutlined, AttachFileRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { parseSender, formatListDate, formatFullDate, makeSnippet, mailPlainText, avatarLetter, avatarColor } from '../../utils/mail-format'
import CodeChip from './CodeChip.vue'

const props = defineProps({
  mail: { type: Object, required: true },
  unread: { type: Boolean, default: false },
  starred: { type: Boolean, default: false },
  checked: { type: Boolean, default: false },
  focused: { type: Boolean, default: false },
  active: { type: Boolean, default: false },
  mobile: { type: Boolean, default: false },
  showTo: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
  canToggleRead: { type: Boolean, default: true },
})
const emit = defineEmits(['open', 'toggle-check', 'toggle-star', 'delete', 'toggle-read'])

const { t, locale } = useScopedI18n('components.MailRow')
const { useUTCDate, mailDensity } = useGlobalState()

const sender = computed(() => parseSender(props.mail.source))
const snippet = computed(() => makeSnippet(mailPlainText(props.mail)))
const time = computed(() => formatListDate(props.mail.created_at, { utc: useUTCDate.value, locale: locale.value }))
const fullTime = computed(() => formatFullDate(props.mail.created_at, { utc: useUTCDate.value, locale: locale.value }))
const hasAttachments = computed(() => (props.mail.attachments?.length || 0) > 0)
const subject = computed(() => props.mail.subject || t('noSubject'))

const stop = (fn) => (event) => { event.stopPropagation(); fn() }
</script>

<template>
  <div v-if="!mobile" class="km-row" role="row" :class="[
    `km-row--${mailDensity}`,
    { 'km-row--unread': unread, 'km-row--checked': checked, 'km-row--focused': focused, 'km-row--active': active }
  ]" :aria-selected="checked" data-testid="mail-row" @click="emit('open')">
    <span v-if="focused" class="km-row__focus" aria-hidden="true" />
    <div class="km-row__lead" @click.stop>
      <n-checkbox :checked="checked" :aria-label="t('select')" @update:checked="emit('toggle-check')" />
      <button type="button" class="km-icon-btn km-icon-btn--sm km-row__star" :class="{ 'is-on': starred }"
        :aria-label="starred ? t('unstar') : t('star')" :title="starred ? t('starred') : t('notStarred')"
        @click="emit('toggle-star')">
        <n-icon :component="starred ? StarRound : StarBorderRound" />
      </button>
    </div>
    <div class="km-row__from" :title="sender.address">{{ sender.name }}</div>
    <div class="km-row__body">
      <span v-if="showTo" class="km-row__to" :title="t('to', { address: mail.address })">{{ mail.address }}</span>
      <span class="km-row__subject">{{ subject }}</span>
      <span v-if="snippet" class="km-row__snippet"> - {{ snippet }}</span>
    </div>
    <div class="km-row__extra">
      <CodeChip :mail="mail" compact />
      <n-icon v-if="hasAttachments" class="km-row__clip" :component="AttachFileRound" :title="t('hasAttachments')" />
    </div>
    <div class="km-row__end">
      <span class="km-row__time" :title="fullTime">{{ time }}</span>
      <div class="km-row__actions" @click.stop>
        <button v-if="canToggleRead" type="button" class="km-icon-btn km-icon-btn--sm"
          :title="unread ? t('markRead') : t('markUnread')" :aria-label="unread ? t('markRead') : t('markUnread')"
          @click="emit('toggle-read')">
          <n-icon :component="unread ? DraftsOutlined : MarkEmailUnreadOutlined" />
        </button>
        <button v-if="canDelete" type="button" class="km-icon-btn km-icon-btn--sm" :title="t('delete')"
          :aria-label="t('delete')" @click="emit('delete')">
          <n-icon :component="DeleteOutlineRound" />
        </button>
      </div>
    </div>
  </div>

  <div v-else class="km-mrow" :class="{ 'km-mrow--unread': unread, 'km-mrow--checked': checked, 'km-mrow--active': active, 'km-mrow--focused': focused }" data-testid="mail-row"
    @click="emit('open')">
    <button type="button" class="km-mrow__avatar" :style="{ background: checked ? 'var(--km-accent)' : avatarColor(sender.address) }"
      :aria-label="t('select')" @click.stop="emit('toggle-check')">
      <span v-if="!checked">{{ avatarLetter(sender.name) }}</span>
      <span v-else>✓</span>
    </button>
    <div class="km-mrow__main">
      <div class="km-mrow__top">
        <span class="km-mrow__from">{{ sender.name }}</span>
        <span class="km-mrow__time" :title="fullTime">{{ time }}</span>
      </div>
      <div v-if="showTo" class="km-mrow__to">{{ t('to', { address: mail.address }) }}</div>
      <div class="km-mrow__subject">{{ subject }}</div>
      <div class="km-mrow__bottom">
        <span class="km-mrow__snippet">{{ snippet }}</span>
        <button type="button" class="km-icon-btn km-icon-btn--sm km-row__star" :class="{ 'is-on': starred }"
          :aria-label="starred ? t('unstar') : t('star')" @click.stop="emit('toggle-star')">
          <n-icon :component="starred ? StarRound : StarBorderRound" />
        </button>
      </div>
      <div class="km-mrow__chip">
        <CodeChip :mail="mail" compact />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* desktop row */
.km-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0;
  height: 40px;
  padding: 0 16px 0 8px;
  background: var(--km-row-read);
  border-bottom: 1px solid var(--km-line-soft);
  color: var(--km-text);
  cursor: pointer;
  font-size: 14px;
}

.km-row--comfortable {
  height: 44px;
}

.km-row--compact {
  height: 32px;
}

.km-row--unread {
  background: var(--km-row-unread);
}

.km-row:hover {
  z-index: 1;
  box-shadow: var(--km-row-shadow);
}

.km-row--checked,
.km-row--active {
  background: var(--km-selected);
}

.km-row__focus {
  position: absolute;
  inset: 0 auto 0 0;
  width: 3px;
  background: var(--km-accent);
}

.km-row__lead {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 2px;
  padding-left: 6px;
}

.km-row__star {
  color: var(--km-faint);
}

.km-row__star.is-on {
  color: var(--km-star);
}

.km-row__from {
  flex: 0 0 200px;
  width: 200px;
  padding: 0 24px 0 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-row__body {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-row__snippet {
  color: var(--km-muted);
}

.km-row__to {
  display: inline-block;
  max-width: 220px;
  margin-right: 8px;
  padding: 0 6px;
  overflow: hidden;
  border-radius: var(--km-radius-sm);
  background: var(--km-secondary);
  color: var(--km-muted);
  font-size: 12px;
  font-weight: 400;
  line-height: 20px;
  text-overflow: ellipsis;
  vertical-align: middle;
  white-space: nowrap;
}

.km-mrow__to {
  overflow: hidden;
  color: var(--km-faint);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-row--unread .km-row__from,
.km-row--unread .km-row__subject,
.km-row--unread .km-row__time {
  font-weight: 700;
}

.km-row--unread .km-row__time {
  color: var(--km-text);
}

.km-row__extra {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  padding-left: 12px;
}

.km-row__clip {
  color: var(--km-faint);
  font-size: 16px;
}

.km-row__end {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex: 0 0 96px;
  padding-left: 12px;
}

.km-row__time {
  font-size: 12px;
  color: var(--km-muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.km-row__actions {
  position: absolute;
  right: -8px;
  display: none;
  align-items: center;
}

.km-row:hover .km-row__time {
  visibility: hidden;
}

.km-row:hover .km-row__actions {
  display: flex;
}

.km-row--comfortable .km-row__from,
.km-row--compact .km-row__from {
  flex-basis: 180px;
  width: 180px;
}

/* mobile row */
.km-mrow {
  display: flex;
  gap: 12px;
  padding: 10px 12px 10px 14px;
  background: var(--km-surface);
  cursor: pointer;
}

.km-mrow--active {
  background: var(--km-selected);
}

.km-mrow--focused {
  box-shadow: inset 3px 0 0 var(--km-accent);
}

.km-mrow--checked {
  background: var(--km-selected);
}

.km-mrow__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  color: #fff;
  font: 500 18px var(--km-font-body);
  cursor: pointer;
}

.km-mrow__main {
  flex: 1;
  min-width: 0;
}

.km-mrow__top,
.km-mrow__bottom {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.km-mrow__from,
.km-mrow__subject,
.km-mrow__snippet {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-mrow__from {
  font-size: 16px;
}

.km-mrow__time {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--km-muted);
}

.km-mrow__snippet {
  color: var(--km-muted);
}

.km-mrow__bottom {
  align-items: center;
  margin-top: -4px;
}

.km-mrow--unread .km-mrow__from,
.km-mrow--unread .km-mrow__subject,
.km-mrow--unread .km-mrow__time {
  font-weight: 700;
  color: var(--km-text);
}

.km-mrow__chip:empty {
  display: none;
}

.km-mrow__chip {
  margin-top: 2px;
}
</style>
