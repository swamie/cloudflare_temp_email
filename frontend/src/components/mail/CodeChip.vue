<script setup>
import { computed } from 'vue'
import { ContentCopyRound, LinkRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { getCachedCode } from '../../utils/extract-code'
import { copyFound } from './copy-found'

// "Copy code 365805" chip. `compact` is the small version on list rows.
const props = defineProps({
  mail: { type: Object, required: true },
  compact: { type: Boolean, default: false },
})

const { t } = useScopedI18n('components.CodeChip')

const found = computed(() => getCachedCode(props.mail))

const label = computed(() => {
  if (!found.value) return ''
  if (found.value.type === 'link') return t('copyLink')
  return props.compact ? found.value.value : t('copyCode', { code: found.value.value })
})

const onClick = (event) => {
  event.stopPropagation()
  copyFound(found.value, t)
}
</script>

<template>
  <button v-if="found" type="button" class="km-chip" :class="{ 'km-chip--compact': compact }"
    :title="found.type === 'link' ? t('copyLinkTip') : t('copyCodeTip')" :data-testid="compact ? 'row-code-chip' : 'code-chip'"
    @click="onClick">
    <n-icon :component="found.type === 'link' ? LinkRound : ContentCopyRound" />
    <span class="km-chip__label">{{ label }}</span>
  </button>
</template>

<style scoped>
.km-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 14px 0 10px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: var(--km-chip);
  color: var(--km-on-chip);
  font: 500 14px var(--km-font-body);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.02em;
  cursor: pointer;
  white-space: nowrap;
}

.km-chip:hover {
  border-color: var(--km-on-chip);
}

.km-chip .n-icon {
  font-size: 16px;
}

.km-chip--compact {
  height: 24px;
  padding: 0 8px 0 6px;
  border-radius: 12px;
  font-size: 12px;
  gap: 4px;
}

.km-chip--compact .n-icon {
  font-size: 13px;
}
</style>
