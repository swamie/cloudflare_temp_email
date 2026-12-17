<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { EditOutlined, InboxRound, SendOutlined, SettingsOutlined, KeyboardOutlined } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { getRouterPathWithLang } from '../../utils'
import { useIsMobile } from '../../utils/composables'
import AddressSwitcher from './AddressSwitcher.vue'

// Left navigation: Compose, Inbox, Sent, Settings. On phones it is a drawer
// opened from the menu button and also holds the address switcher.
const route = useRoute()
const router = useRouter()
const isMobile = useIsMobile()
const { openSettings, settings, composeOpen, sidebarCollapsed, sidebarOpen, showShortcutHelp } = useGlobalState()
const { t, locale } = useScopedI18n('components.Sidebar')

const canSend = computed(() => openSettings.value.enableSendMail && !!settings.value.address)

const current = computed(() => {
  const path = route.path.replace(/^\/(zh|en|es|pt-BR|ja|de)(?=\/|$)/, '')
  if (path.startsWith('/sent')) return 'sent'
  if (path.startsWith('/settings')) return 'settings'
  return 'inbox'
})

const items = computed(() => [
  { key: 'inbox', path: '/', icon: InboxRound, label: t('inbox'), show: !!settings.value.address },
  { key: 'sent', path: '/sent', icon: SendOutlined, label: t('sent'), show: canSend.value },
  { key: 'settings', path: '/settings', icon: SettingsOutlined, label: t('settings'), show: true },
].filter((item) => item.show))

const go = async (path) => {
  sidebarOpen.value = false
  await router.push(getRouterPathWithLang(path, locale.value))
}

const compose = () => {
  sidebarOpen.value = false
  composeOpen.value = true
}

const collapsed = computed(() => !isMobile.value && sidebarCollapsed.value)
</script>

<template>
  <nav class="km-side" :class="{ 'km-side--collapsed': collapsed }" :aria-label="t('label')">
    <div v-if="isMobile" class="km-side__brand">
      <img src="/logo.svg" alt="" width="28" height="28" />
      <span>Kimolo <b>Mail</b></span>
    </div>
    <div v-if="isMobile && settings.address" class="km-side__addr">
      <AddressSwitcher block />
    </div>
    <button v-if="canSend && !isMobile" type="button" class="km-side__compose" :title="t('compose')"
      data-testid="compose" @click="compose">
      <n-icon :component="EditOutlined" />
      <span v-if="!collapsed">{{ t('compose') }}</span>
    </button>
    <ul class="km-side__list">
      <li v-for="item in items" :key="item.key">
        <button type="button" class="km-side__item" :class="{ 'is-active': current === item.key }"
          :aria-current="current === item.key ? 'page' : undefined" :title="item.label"
          :data-testid="`nav-${item.key}`" @click="go(item.path)">
          <n-icon :component="item.icon" />
          <span v-if="!collapsed" class="km-side__label">{{ item.label }}</span>
        </button>
      </li>
      <li v-if="!isMobile && settings.address">
        <button type="button" class="km-side__item" :title="t('shortcuts')" @click="showShortcutHelp = true">
          <n-icon :component="KeyboardOutlined" />
          <span v-if="!collapsed" class="km-side__label">{{ t('shortcuts') }}</span>
        </button>
      </li>
    </ul>
  </nav>
</template>

<style scoped>
.km-side {
  display: flex;
  flex-direction: column;
  width: var(--km-sidebar);
  min-width: 0;
  padding: 8px 16px 16px 8px;
  box-sizing: border-box;
}

.km-side--collapsed {
  width: 72px;
  padding-right: 8px;
}

.km-side__brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 16px 16px;
  font-size: 20px;
}

.km-side__brand b {
  font-weight: 500;
}

.km-side__addr {
  padding: 0 8px 12px;
}

.km-side__compose {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  align-self: flex-start;
  height: 56px;
  min-width: 56px;
  margin: 0 0 16px;
  padding: 0 24px 0 16px;
  border: 0;
  border-radius: 16px;
  background: var(--km-compose);
  color: var(--km-on-compose);
  font: 500 14px var(--km-font-body);
  cursor: pointer;
  transition: box-shadow 0.15s;
}

.km-side__compose:hover {
  box-shadow: var(--km-shadow);
}

.km-side--collapsed .km-side__compose {
  justify-content: center;
  padding: 0;
}

.km-side__compose .n-icon {
  font-size: 24px;
}

.km-side__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.km-side__item {
  display: flex;
  align-items: center;
  gap: 18px;
  width: 100%;
  height: 32px;
  padding: 0 12px 0 26px;
  border: 0;
  border-radius: 0 16px 16px 0;
  background: transparent;
  color: var(--km-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.km-side--collapsed .km-side__item {
  justify-content: center;
  width: 56px;
  padding: 0;
  border-radius: 16px;
  margin-left: 8px;
}

.km-side__item:hover {
  background: var(--km-hover);
}

.km-side__item.is-active {
  background: var(--km-accent-soft);
  font-weight: 700;
}

.km-side__item .n-icon {
  font-size: 20px;
  color: var(--km-muted);
}

.km-side__item.is-active .n-icon {
  color: var(--km-text);
}

@media (max-width: 767px) {
  .km-side {
    width: 100%;
    padding: 8px 12px 16px 0;
  }

  .km-side__item {
    height: 48px;
  }
}
</style>
