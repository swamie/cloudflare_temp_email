<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { MenuFilled, SearchRound, CloseRound, HelpOutlineRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { getRouterPathWithLang } from '../../utils'
import { useIsMobile } from '../../utils/composables'
import AddressSwitcher from './AddressSwitcher.vue'
import AccountMenu from './AccountMenu.vue'
import QuickSettings from './QuickSettings.vue'

const props = defineProps({
  // show the menu button and search (pages with the sidebar)
  mailPage: { type: Boolean, default: false },
})

const router = useRouter()
const isMobile = useIsMobile()
const { settings, searchQuery, sidebarCollapsed, sidebarOpen, showShortcutHelp, keyboardShortcuts } = useGlobalState()
const { t, locale } = useScopedI18n('components.TopBar')

const showSearch = computed(() => props.mailPage && !!settings.value.address)

const toggleMenu = () => {
  if (isMobile.value) sidebarOpen.value = !sidebarOpen.value
  else sidebarCollapsed.value = !sidebarCollapsed.value
}

const goHome = async () => {
  searchQuery.value = ''
  await router.push(getRouterPathWithLang('/', locale.value))
}

const onSearchKey = (event) => {
  if (event.key === 'Escape') {
    searchQuery.value = ''
    event.target.blur()
  }
}
</script>

<template>
  <header class="km-top" :class="{ 'km-top--mobile': isMobile }">
    <div class="km-top__start">
      <button v-if="mailPage || isMobile" type="button" class="km-icon-btn km-top__menu" :aria-label="t('menu')"
        :title="t('menu')" data-testid="menu-button" @click="toggleMenu">
        <n-icon :component="MenuFilled" />
      </button>
      <button v-if="!isMobile || !showSearch" type="button" class="km-top__brand" :aria-label="t('home')" @click="goHome">
        <img src="/logo.svg" alt="" width="32" height="32" />
        <span class="km-top__name">Kimolo <b>Mail</b></span>
      </button>
    </div>

    <div v-if="showSearch" class="km-top__search" role="search">
      <n-icon :component="SearchRound" class="km-top__search-icon" />
      <input id="km-search" v-model="searchQuery" type="search" autocomplete="off" :placeholder="t('search')"
        :aria-label="t('search')" data-testid="search-input" @keydown="onSearchKey" />
      <button v-if="searchQuery" type="button" class="km-icon-btn km-icon-btn--sm" :aria-label="t('clearSearch')"
        :title="t('clearSearch')" @click="searchQuery = ''">
        <n-icon :component="CloseRound" />
      </button>
    </div>
    <div v-else class="km-top__fill" />

    <div class="km-top__end">
      <AddressSwitcher v-if="settings.address && !isMobile" class="km-top__addr" />
      <button v-if="!isMobile && mailPage && keyboardShortcuts && settings.address" type="button" class="km-icon-btn" :title="t('help')"
        :aria-label="t('help')" @click="showShortcutHelp = true">
        <n-icon :component="HelpOutlineRound" />
      </button>
      <QuickSettings v-if="!isMobile" />
      <AccountMenu />
    </div>
  </header>
</template>

<style scoped>
.km-top {
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--km-top-bar);
  padding: 8px 8px 8px 8px;
  box-sizing: border-box;
}

.km-top__start {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  width: calc(var(--km-sidebar) - 16px);
  gap: 4px;
  padding-left: 4px;
}

.km-top__menu {
  width: 48px;
  height: 48px;
}

.km-top__brand {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 8px 0 4px;
  border: 0;
  background: none;
  color: var(--km-text);
  font: inherit;
  cursor: pointer;
}

.km-top__name {
  font-size: 22px;
  white-space: nowrap;
}

.km-top__name b {
  font-weight: 500;
}

.km-top__search {
  display: flex;
  align-items: center;
  flex: 1 1 auto;
  max-width: 720px;
  height: 48px;
  padding: 0 8px 0 16px;
  border-radius: var(--km-radius-pill);
  background: var(--km-field);
  transition: background 0.15s, box-shadow 0.15s;
}

.km-top__search:focus-within {
  background: var(--km-field-focus);
  box-shadow: var(--km-shadow);
}

.km-top__search-icon {
  flex: 0 0 auto;
  font-size: 22px;
  color: var(--km-muted);
}

.km-top__search input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 12px;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--km-text);
  font: 16px var(--km-font-body);
}

.km-top__search input::-webkit-search-cancel-button {
  display: none;
}

.km-top__fill {
  flex: 1;
}

.km-top__end {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
  margin-left: auto;
  padding-left: 8px;
}

.km-top__addr {
  margin-right: 8px;
}

.km-top--mobile {
  gap: 4px;
  padding: 8px 8px 4px;
}

.km-top--mobile .km-top__start {
  width: auto;
  padding-left: 0;
}

.km-top--mobile .km-top__name {
  font-size: 18px;
}

.km-top--mobile .km-top__search {
  height: 44px;
  padding-left: 12px;
}

@media (max-width: 1100px) {
  .km-top:not(.km-top--mobile) .km-top__start {
    width: auto;
  }
}
</style>
