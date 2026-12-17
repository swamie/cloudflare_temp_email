<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import { useMessage, useNotification } from 'naive-ui'
import { EditOutlined } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'

import { useGlobalState } from '../../store'
import { api } from '../../api'
import { hashPassword } from '../../utils'
import { useIsMobile } from '../../utils/composables'
import { APP_CONFIG } from '../../config'
import Turnstile from '../Turnstile.vue'
import AddressCredentialModal from '../AddressCredentialModal.vue'
import TopBar from './TopBar.vue'
import Sidebar from './Sidebar.vue'
import Snackbar from './Snackbar.vue'
import ShortcutHelp from './ShortcutHelp.vue'
import ComposeWindow from './ComposeWindow.vue'
import LocalAddress from '../../views/index/LocalAddress.vue'
import AddressManagement from '../../views/user/AddressManagement.vue'
import TelegramAddress from '../../views/index/TelegramAddress.vue'

// Everything around the page: top bar, sidebar on mail pages, and the
// app-wide dialogs (site password, manage addresses, sign-in details,
// shortcuts, compose, snackbar).
const route = useRoute()
const message = useMessage()
const notification = useNotification()
const isMobile = useIsMobile()
const {
  showAuth, auth, loading, openSettings, userSettings, settings, jwt, addressPassword, showAddressCredential,
  showAddressManage, sidebarOpen, composeOpen, userJwt, isTelegram,
} = useGlobalState()
const { t } = useScopedI18n('components.AppShell')

const path = computed(() => route.path.replace(/^\/(zh|en|es|pt-BR|ja|de)(?=\/|$)/, '') || '/')
const bare = computed(() => /^\/(overwatch|telegram_mail)\b/.test(path.value))
const mailPage = computed(() => path.value === '/' || path.value.startsWith('/sent') || path.value.startsWith('/settings'))
const canCompose = computed(() => openSettings.value.enableSendMail && !!settings.value.address)

const adClient = APP_CONFIG.GOOGLE_AD_CLIENT
const adSlot = APP_CONFIG.GOOGLE_AD_SLOT
const showAd = computed(() => !isMobile.value && adClient && adSlot && !bare.value)

// site password ("needAuth")
const cfToken = ref('')
const turnstileRef = ref(null)
const siteLogin = async () => {
  try {
    await api.fetch('/open_api/site_login', {
      method: 'POST',
      body: JSON.stringify({ password: await hashPassword(auth.value), cf_token: cfToken.value }),
    })
    location.reload()
  } catch (error) {
    message.error(error.message || 'error')
    turnstileRef.value?.refresh?.()
  }
}

useHead({
  title: () => openSettings.value.title || t('title'),
  meta: [{ name: 'description', content: () => openSettings.value.description || t('title') }],
})

onMounted(async () => {
  await api.getOpenSettings(message, notification)
  if (!userSettings.value.user_id) await api.getUserSettings(message)
  if (!bare.value) {
    try {
      await api.getSettings()
    } catch (error) {
      console.error(error)
    }
  }
})
</script>

<template>
  <div class="km-app" :class="{ 'km-app--mail': mailPage && !bare, 'km-app--mobile': isMobile }">
    <TopBar v-if="!bare" :mail-page="mailPage" />
    <div class="km-app__body">
      <Sidebar v-if="mailPage && !bare && !isMobile" class="km-app__side" />
      <main class="km-app__main" :class="{ 'km-app__main--bare': bare }">
        <router-view />
      </main>
      <aside v-if="showAd" class="km-app__ad">
        <ins class="adsbygoogle" style="display:block" :data-ad-client="adClient" :data-ad-slot="adSlot"
          data-ad-format="auto" data-full-width-responsive="true"></ins>
      </aside>
    </div>

    <n-drawer v-if="isMobile && !bare" v-model:show="sidebarOpen" placement="left" width="min(320px, 86vw)">
      <n-drawer-content :native-scrollbar="false" body-content-style="padding: 0;">
        <Sidebar />
      </n-drawer-content>
    </n-drawer>

    <button v-if="isMobile && mailPage && canCompose && !composeOpen" type="button" class="km-fab"
      :aria-label="t('compose')" data-testid="compose-fab" @click="composeOpen = true">
      <n-icon :component="EditOutlined" />
      <span>{{ t('compose') }}</span>
    </button>

    <ComposeWindow v-if="canCompose" />
    <ShortcutHelp />
    <Snackbar />

    <AddressCredentialModal v-model:show="showAddressCredential" :address="settings.address" :jwt="jwt"
      :address-password="addressPassword" />
    <n-modal v-model:show="showAddressManage" preset="card" :title="t('manageAddresses')"
      style="width: min(760px, 96vw);" data-testid="manage-addresses">
      <TelegramAddress v-if="isTelegram" />
      <AddressManagement v-else-if="userJwt" />
      <LocalAddress v-else />
    </n-modal>

    <n-modal :show="showAuth && !bare" :closable="false" :close-on-esc="false" :mask-closable="false" preset="dialog"
      :title="t('sitePasswordTitle')" :show-icon="false" style="max-width: 420px;">
      <p class="km-app__tip">{{ t('sitePasswordTip') }}</p>
      <n-input v-model:value="auth" type="password" show-password-on="click" size="large"
        :placeholder="t('password')" @keyup.enter="siteLogin" />
      <Turnstile v-if="openSettings.enableGlobalTurnstileCheck" ref="turnstileRef" v-model:value="cfToken" />
      <template #action>
        <n-button :loading="loading" type="primary" size="large" block @click="siteLogin">{{ t('continue') }}</n-button>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.km-app {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.km-app__body {
  display: flex;
  flex: 1;
  min-height: 0;
}

.km-app--mail {
  height: 100vh;
  overflow: hidden;
}

.km-app__side {
  flex: 0 0 auto;
  overflow-y: auto;
}

.km-app__main {
  flex: 1;
  min-width: 0;
  padding: 0 16px 16px;
}

.km-app--mail .km-app__main {
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding-left: 0;
}

.km-app__main--bare {
  padding: 0;
}

.km-app__ad {
  flex: 0 0 160px;
  padding-right: 16px;
}

.km-app__tip {
  margin: 0 0 12px;
  color: var(--km-muted);
}

.km-fab {
  position: fixed;
  right: 16px;
  bottom: 16px;
  z-index: 1500;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  height: 56px;
  padding: 0 20px 0 16px;
  border: 0;
  border-radius: 16px;
  background: var(--km-compose);
  color: var(--km-on-compose);
  box-shadow: var(--km-shadow);
  font: 500 14px var(--km-font-body);
  cursor: pointer;
}

.km-fab .n-icon {
  font-size: 24px;
}

@media (max-width: 767px) {
  .km-app__main,
  .km-app--mail .km-app__main {
    padding: 0;
  }

  .km-app--mail {
    height: auto;
    min-height: 100vh;
    overflow: visible;
  }
}
</style>
