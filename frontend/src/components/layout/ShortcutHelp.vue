<script setup>
import { computed } from 'vue'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'

const { showShortcutHelp, keyboardShortcuts } = useGlobalState()
const { t } = useScopedI18n('components.ShortcutHelp')

const rows = computed(() => [
  { keys: ['j'], label: t('older') },
  { keys: ['k'], label: t('newer') },
  { keys: ['o', 'Enter'], label: t('open') },
  { keys: ['u'], label: t('back') },
  { keys: ['x'], label: t('select') },
  { keys: ['s'], label: t('star') },
  { keys: ['#'], label: t('delete') },
  { keys: ['Shift', 'u'], label: t('markUnread'), combo: true },
  { keys: ['Shift', 'i'], label: t('markRead'), combo: true },
  { keys: ['c'], label: t('copyCode') },
  { keys: ['/'], label: t('search') },
  { keys: ['?'], label: t('help') },
])
</script>

<template>
  <n-modal v-model:show="showShortcutHelp" preset="card" :title="t('title')" style="width: min(560px, 94vw);"
    data-testid="shortcut-help">
    <table class="km-keys">
      <tbody>
        <tr v-for="row in rows" :key="row.label">
          <td class="km-keys__keys">
            <template v-for="(key, i) in row.keys" :key="key">
              <span v-if="i > 0" class="km-keys__sep">{{ row.combo ? '+' : t('or') }}</span>
              <kbd>{{ key }}</kbd>
            </template>
          </td>
          <td>{{ row.label }}</td>
        </tr>
      </tbody>
    </table>
    <template #footer>
      <n-space justify="space-between" align="center">
        <span class="km-keys__note">{{ t('note') }}</span>
        <n-switch v-model:value="keyboardShortcuts">
          <template #checked>{{ t('on') }}</template>
          <template #unchecked>{{ t('off') }}</template>
        </n-switch>
      </n-space>
    </template>
  </n-modal>
</template>

<style scoped>
.km-keys {
  width: 100%;
  border-collapse: collapse;
}

.km-keys td {
  padding: 6px 0;
  border-bottom: 1px solid var(--km-line-soft);
}

.km-keys__keys {
  width: 160px;
  white-space: nowrap;
}

.km-keys__sep {
  margin: 0 6px;
  color: var(--km-faint);
  font-size: 12px;
}

.km-keys__note {
  color: var(--km-muted);
  font-size: 13px;
}
</style>
