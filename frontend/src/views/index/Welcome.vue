<script setup>
import { useRouter } from 'vue-router'
import { PersonOutlineRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'

import { useGlobalState } from '../../store'
import { getRouterPathWithLang } from '../../utils'
import Login from '../common/Login.vue'
import TelegramAddress from './TelegramAddress.vue'
import AddressManagement from '../user/AddressManagement.vue'

// Shown when no address is open: create one, sign in with a saved one, or
// pick one from the signed-in account.
const router = useRouter()
const { jwt, userJwt, isTelegram } = useGlobalState()
const { t, locale } = useScopedI18n('views.index.Welcome')

const toAccount = async () => {
  await router.push(getRouterPathWithLang('/user', locale.value))
}
</script>

<template>
  <div class="km-welcome km-panel">
    <TelegramAddress v-if="isTelegram" />
    <div v-else-if="userJwt" class="km-welcome__inner km-welcome__inner--wide">
      <h1>{{ t('pickTitle') }}</h1>
      <p class="km-welcome__sub">{{ t('pickSubtitle') }}</p>
      <AddressManagement />
    </div>
    <div v-else class="km-welcome__inner">
      <img src="/logo.svg" alt="" width="56" height="56" class="km-welcome__logo" />
      <h1>{{ t('title') }}</h1>
      <p class="km-welcome__sub">{{ t('subtitle') }}</p>
      <n-alert v-if="jwt" type="warning" :show-icon="false" class="km-welcome__alert">
        {{ t('addressError') }}
      </n-alert>
      <div class="km-welcome__card">
        <Login />
      </div>
      <div class="km-welcome__or"><span>{{ t('or') }}</span></div>
      <n-button size="large" block secondary data-testid="welcome-account" @click="toAccount">
        <template #icon><n-icon :component="PersonOutlineRound" /></template>
        {{ t('signInAccount') }}
      </n-button>
    </div>
  </div>
</template>

<style scoped>
.km-welcome {
  flex: 1;
  overflow: auto;
  padding: 48px 24px;
}

.km-welcome__inner {
  max-width: 480px;
  margin: 0 auto;
  text-align: center;
}

.km-welcome__inner--wide {
  max-width: 900px;
  text-align: left;
}

.km-welcome__logo {
  border-radius: 12px;
}

.km-welcome h1 {
  margin: 16px 0 8px;
  font-size: 28px;
  font-weight: 400;
}

.km-welcome__sub {
  margin: 0 0 24px;
  color: var(--km-muted);
  font-size: 16px;
}

.km-welcome__alert {
  margin-bottom: 16px;
  text-align: left;
}

.km-welcome__card {
  padding: 24px;
  border: 1px solid var(--km-line);
  border-radius: var(--km-radius-md);
  text-align: left;
}

.km-welcome__or {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 20px 0;
  color: var(--km-faint);
  font-size: 13px;
}

.km-welcome__or::before,
.km-welcome__or::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--km-line);
}

@media (max-width: 767px) {
  .km-welcome {
    padding: 24px 16px;
    border-radius: 0;
  }
}
</style>
