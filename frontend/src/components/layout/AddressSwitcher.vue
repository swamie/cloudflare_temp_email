<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { onKeyStroke, useLocalStorage } from '@vueuse/core'
import { useMessage } from 'naive-ui'
import { ContentCopyRound, ArrowDropDownRound, CheckRound, ManageAccountsOutlined, KeyRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'

import { useGlobalState } from '../../store'
import { api } from '../../api'
import { copyText } from '../../utils/clipboard'
import { useSnackbar } from '../../utils/snackbar'

// Current address with a copy button, and a menu to switch to another saved
// address. Addresses come from the account (when signed in) and from this
// browser's saved list. Switching stores the new credential and reloads.
const props = defineProps({
  // full width layout for the mobile drawer
  block: { type: Boolean, default: false },
})

const message = useMessage()
const snackbar = useSnackbar()
const {
  jwt, settings, userJwt, isTelegram, openSettings, telegramApp, showAddressManage, showAddressCredential,
} = useGlobalState()
const { t } = useScopedI18n('components.AddressSwitcher')

const open = ref(false)
onKeyStroke('Escape', () => { open.value = false })
const loadingList = ref(false)
const groups = ref([])
const localAddressCache = useLocalStorage('LocalAddressCache', [])

const formatAddressLabel = (address) => {
  if (!address) return address
  const domain = address.split('@')[1]
  const domainLabel = openSettings.value.domains.find((d) => d.value === domain)?.label
  if (!domainLabel) return address
  return address.replace('@' + domain, `@${domainLabel}`)
}

const currentLabel = computed(() => formatAddressLabel(settings.value.address))

const parseJwtAddress = (curJwt) => {
  try {
    const payload = JSON.parse(decodeURIComponent(atob(curJwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))))
    return payload.address
  } catch {
    return null
  }
}

const buildLocal = (exclude = new Set()) => {
  if (typeof jwt.value === 'string' && jwt.value && !localAddressCache.value.includes(jwt.value)) {
    localAddressCache.value.push(jwt.value)
  }
  return localAddressCache.value
    .map((curJwt) => {
      const address = parseJwtAddress(curJwt)
      if (!address || exclude.has(address)) return null
      return { key: `local:${curJwt}`, scope: 'local', payload: curJwt, address }
    })
    .filter(Boolean)
}

const buildUser = async () => {
  try {
    const { results } = await api.fetch('/user_api/bind_address?limit=100&offset=0')
    return (results || [])
      .map((row) => ({ key: `user:${row.id}`, scope: 'user', payload: String(row.id), address: row.address || row.name }))
      .filter((item) => item.address)
  } catch (error) {
    message.error(error.message || 'error')
    return []
  }
}

const buildTelegram = async () => {
  try {
    const rows = await api.fetch('/telegram/get_bind_address', {
      method: 'POST',
      body: JSON.stringify({ initData: telegramApp.value.initData }),
    })
    return (rows || [])
      .filter((row) => row?.address && row?.jwt)
      .map((row) => ({ key: `tg:${row.jwt}`, scope: 'tg', payload: row.jwt, address: row.address }))
  } catch (error) {
    message.error(error.message || 'error')
    return []
  }
}

const refreshList = async () => {
  loadingList.value = true
  try {
    if (isTelegram.value) {
      groups.value = [{ label: t('telegramAddresses'), items: await buildTelegram() }]
      return
    }
    const next = []
    if (userJwt.value) {
      const userItems = await buildUser()
      if (userItems.length) next.push({ label: t('accountAddresses'), items: userItems })
      const localItems = buildLocal(new Set(userItems.map((i) => i.address)))
      if (localItems.length) next.push({ label: t('browserAddresses'), items: localItems })
    } else {
      const localItems = buildLocal()
      if (localItems.length) next.push({ label: t('browserAddresses'), items: localItems })
    }
    groups.value = next
  } finally {
    loadingList.value = false
  }
}

const switchTo = async (item) => {
  open.value = false
  if (item.address === settings.value.address) return
  if (item.scope === 'local' || item.scope === 'tg') {
    jwt.value = item.payload
    location.reload()
    return
  }
  try {
    const res = await api.fetch(`/user_api/bind_address_jwt/${item.payload}`)
    if (!res?.jwt) {
      message.error(t('switchFailed'))
      return
    }
    jwt.value = res.jwt
    location.reload()
  } catch (error) {
    message.error(error.message || 'error')
  }
}

const copy = async () => {
  const ok = await copyText(settings.value.address)
  snackbar.show(ok ? t('copied') : t('copyFailed', { value: settings.value.address }), { duration: ok ? 4000 : 10000 })
}

const manage = () => {
  open.value = false
  showAddressManage.value = true
}

const showCredential = () => {
  open.value = false
  showAddressCredential.value = true
}

onMounted(refreshList)
watch([userJwt, isTelegram, () => settings.value.address], refreshList)
</script>

<template>
  <div class="km-addr" :class="{ 'km-addr--block': block }">
    <n-popover v-model:show="open" trigger="click" placement="bottom-start" :show-arrow="false" raw
      class="km-addr__pop">
      <template #trigger>
        <button type="button" class="km-addr__btn" :aria-label="t('switchAddress')" :title="t('switchAddress')"
          data-testid="address-switcher">
          <span class="km-addr__text">
            <span class="km-addr__label">{{ t('label') }}</span>
            <span class="km-addr__value" data-testid="current-address">{{ currentLabel }}</span>
          </span>
          <n-icon :component="ArrowDropDownRound" class="km-addr__caret" />
        </button>
      </template>
      <div class="km-addr__menu">
        <n-spin :show="loadingList" size="small">
          <div v-for="group in groups" :key="group.label" class="km-addr__group">
            <div class="km-addr__group-label">{{ group.label }}</div>
            <button v-for="item in group.items" :key="item.key" type="button" class="km-addr__item"
              :class="{ 'is-current': item.address === settings.address }" @click="switchTo(item)">
              <n-icon :component="CheckRound" class="km-addr__check" />
              <span>{{ formatAddressLabel(item.address) }}</span>
            </button>
          </div>
          <div v-if="!groups.length && !loadingList" class="km-addr__empty">{{ t('noOtherAddresses') }}</div>
        </n-spin>
        <div class="km-addr__divider" />
        <button type="button" class="km-addr__item" @click="manage">
          <n-icon :component="ManageAccountsOutlined" />
          <span>{{ t('manage') }}</span>
        </button>
        <button type="button" class="km-addr__item" @click="showCredential">
          <n-icon :component="KeyRound" />
          <span>{{ t('signInDetails') }}</span>
        </button>
      </div>
    </n-popover>
    <button type="button" class="km-icon-btn km-addr__copy" :title="t('copy')" :aria-label="t('copy')"
      data-testid="copy-address" @click="copy">
      <n-icon :component="ContentCopyRound" />
    </button>
  </div>
</template>

<style scoped>
.km-addr {
  display: flex;
  align-items: center;
  min-width: 0;
  height: 48px;
  padding: 0 4px 0 0;
  border-radius: var(--km-radius-pill);
  background: var(--km-field);
}

.km-addr--block {
  width: 100%;
}

.km-addr__btn {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  height: 48px;
  padding: 0 8px 0 18px;
  border: 0;
  border-radius: var(--km-radius-pill);
  background: transparent;
  color: var(--km-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.km-addr--block .km-addr__btn {
  flex: 1;
}

.km-addr__btn:hover {
  background: var(--km-hover);
}

.km-addr__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}

.km-addr__label {
  color: var(--km-muted);
  font-size: 11px;
}

.km-addr__value {
  max-width: 280px;
  overflow: hidden;
  font-size: 14px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-addr--block .km-addr__value {
  max-width: none;
}

.km-addr__caret {
  flex: 0 0 auto;
  font-size: 20px;
  color: var(--km-muted);
}

.km-addr__menu {
  min-width: 300px;
  max-width: 380px;
  max-height: 70vh;
  overflow: auto;
  padding: 8px 0;
  border-radius: var(--km-radius-md);
  background: var(--km-raised);
  box-shadow: var(--km-shadow);
}

.km-addr__group-label {
  padding: 8px 16px 4px;
  color: var(--km-muted);
  font-size: 12px;
  font-weight: 500;
}

.km-addr__item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 40px;
  padding: 0 16px;
  border: 0;
  background: transparent;
  color: var(--km-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.km-addr__item span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-addr__item:hover {
  background: var(--km-hover);
}

.km-addr__item .n-icon {
  flex: 0 0 auto;
  font-size: 18px;
  color: var(--km-muted);
}

.km-addr__check {
  visibility: hidden;
}

.km-addr__item.is-current {
  font-weight: 500;
}

.km-addr__item.is-current .km-addr__check {
  visibility: visible;
  color: var(--km-accent);
}

.km-addr__empty {
  padding: 8px 16px;
  color: var(--km-faint);
}

.km-addr__divider {
  height: 1px;
  margin: 8px 0;
  background: var(--km-line-soft);
}
</style>
