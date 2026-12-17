<script setup>
import { onKeyStroke } from '@vueuse/core'
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  AccountCircleOutlined, ExitToAppRound, AdminPanelSettingsOutlined, ManageAccountsOutlined, PersonOutlineRound,
} from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { getRouterPathWithLang } from '../../utils'
import { avatarColor, avatarLetter } from '../../utils/mail-format'

// Round avatar in the top right. Holds the account links: account page,
// manage addresses, admin sign-in, sign out.
const ADMIN_SIGN_IN_URL = 'https://admin.kimolo.dev'

const router = useRouter()
const {
  userSettings, userJwt, adminAuth, showAdminPage, isTelegram, settings, showAddressManage, showAdminAuth,
} = useGlobalState()
const { t, locale } = useScopedI18n('components.AccountMenu')

const open = ref(false)
onKeyStroke('Escape', () => { open.value = false })
const signedIn = computed(() => !!userSettings.value.user_email)
const name = computed(() => userSettings.value.user_email || settings.value.address || '')

const go = async (path) => {
  open.value = false
  await router.push(getRouterPathWithLang(path, locale.value))
}

const manageAddresses = () => {
  open.value = false
  showAddressManage.value = true
}

const signOut = () => {
  open.value = false
  userJwt.value = ''
  location.reload()
}

const adminSignOut = async () => {
  open.value = false
  adminAuth.value = ''
  showAdminAuth.value = false
  await go('/')
  location.reload()
}
</script>

<template>
  <n-popover v-model:show="open" trigger="click" placement="bottom-end" :show-arrow="false" raw>
    <template #trigger>
      <button type="button" class="km-avatar" :aria-label="t('openMenu')" :title="signedIn ? name : t('openMenu')"
        data-testid="account-menu">
        <span v-if="signedIn" class="km-avatar__circle" :style="{ background: avatarColor(name) }">
          {{ avatarLetter(name) }}
        </span>
        <n-icon v-else :component="AccountCircleOutlined" class="km-avatar__icon" />
      </button>
    </template>
    <div class="km-acc">
      <div class="km-acc__head">
        <span class="km-acc__big" :style="{ background: signedIn ? avatarColor(name) : 'var(--km-faint)' }">
          <template v-if="signedIn">{{ avatarLetter(name) }}</template>
          <n-icon v-else :component="PersonOutlineRound" />
        </span>
        <div class="km-acc__who">
          <div class="km-acc__title">{{ signedIn ? t('hello') : t('notSignedIn') }}</div>
          <div v-if="signedIn" class="km-acc__email">{{ userSettings.user_email }}</div>
          <div v-else class="km-acc__hint">{{ t('signInHint') }}</div>
        </div>
      </div>
      <div class="km-acc__actions">
        <button v-if="!isTelegram" type="button" class="km-acc__item" data-testid="menu-account" @click="go('/user')">
          <n-icon :component="ManageAccountsOutlined" />
          <span>{{ signedIn ? t('account') : t('signIn') }}</span>
        </button>
        <button v-if="settings.address || signedIn" type="button" class="km-acc__item" @click="manageAddresses">
          <n-icon :component="AccountCircleOutlined" />
          <span>{{ t('manageAddresses') }}</span>
        </button>
        <button v-if="showAdminPage" type="button" class="km-acc__item" data-testid="menu-admin" @click="go('/admin')">
          <n-icon :component="AdminPanelSettingsOutlined" />
          <span>{{ t('adminConsole') }}</span>
        </button>
        <a v-else class="km-acc__item" :href="ADMIN_SIGN_IN_URL" target="_blank" rel="noopener noreferrer"
          data-testid="menu-admin-sign-in" @click="open = false">
          <n-icon :component="AdminPanelSettingsOutlined" />
          <span>{{ t('adminSignIn') }}</span>
        </a>
        <button v-if="adminAuth" type="button" class="km-acc__item" @click="adminSignOut">
          <n-icon :component="ExitToAppRound" />
          <span>{{ t('adminSignOut') }}</span>
        </button>
        <button v-if="userJwt" type="button" class="km-acc__item" data-testid="menu-sign-out" @click="signOut">
          <n-icon :component="ExitToAppRound" />
          <span>{{ t('signOut') }}</span>
        </button>
      </div>
    </div>
  </n-popover>
</template>

<style scoped>
.km-avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}

.km-avatar:hover {
  background: var(--km-hover);
}

.km-avatar__circle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: #fff;
  font-size: 15px;
  font-weight: 500;
}

.km-avatar__icon {
  font-size: 32px;
  color: var(--km-muted);
}

.km-acc {
  width: 340px;
  max-width: calc(100vw - 24px);
  padding: 16px 0 8px;
  border-radius: 28px;
  background: var(--km-raised);
  box-shadow: var(--km-shadow);
}

.km-acc__head {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 24px 16px;
  border-bottom: 1px solid var(--km-line-soft);
}

.km-acc__big {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  color: #fff;
  font-size: 22px;
}

.km-acc__who {
  min-width: 0;
}

.km-acc__title {
  font-size: 16px;
}

.km-acc__email,
.km-acc__hint {
  overflow: hidden;
  color: var(--km-muted);
  font-size: 13px;
  text-overflow: ellipsis;
}

.km-acc__actions {
  padding-top: 8px;
}

.km-acc__item {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  min-height: 44px;
  padding: 0 24px;
  border: 0;
  background: transparent;
  color: var(--km-text);
  font: inherit;
  text-align: left;
  text-decoration: none;
  cursor: pointer;
}

.km-acc__item:hover {
  background: var(--km-hover);
}

.km-acc__item .n-icon {
  font-size: 20px;
  color: var(--km-muted);
}
</style>
