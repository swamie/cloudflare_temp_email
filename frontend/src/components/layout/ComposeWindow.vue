<script setup>
import { defineAsyncComponent, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CloseRound, RemoveRound, OpenInFullRound, CloseFullscreenRound } from '@vicons/material'
import { useScopedI18n } from '@/i18n/app'
import { useGlobalState } from '../../store'
import { getRouterPathWithLang } from '../../utils'
import { useSnackbar } from '../../utils/snackbar'

// Floating "New message" window in the bottom right, like webmail compose.
// It wraps the existing send form, which keeps its draft in sessionStorage.
const SendMail = defineAsyncComponent(() => import('../../views/index/SendMail.vue'))

const router = useRouter()
const snackbar = useSnackbar()
const { composeOpen, sendMailModel } = useGlobalState()
const { t, locale } = useScopedI18n('components.ComposeWindow')

const minimized = ref(false)
const expanded = ref(false)

const onSent = async () => {
  composeOpen.value = false
  snackbar.show(t('sent'))
  await router.push(getRouterPathWithLang('/sent', locale.value))
}

const close = () => {
  composeOpen.value = false
  minimized.value = false
}
</script>

<template>
  <div v-if="composeOpen" class="km-compose"
    :class="{ 'km-compose--min': minimized, 'km-compose--max': expanded && !minimized }" role="dialog"
    :aria-label="t('title')" data-testid="compose-window">
    <div class="km-compose__head" @click="minimized && (minimized = false)">
      <span class="km-compose__title">{{ sendMailModel.subject || t('title') }}</span>
      <button type="button" class="km-compose__btn" :aria-label="minimized ? t('restore') : t('minimize')"
        :title="minimized ? t('restore') : t('minimize')" @click.stop="minimized = !minimized">
        <n-icon :component="RemoveRound" />
      </button>
      <button type="button" class="km-compose__btn" :aria-label="expanded ? t('exitFullScreen') : t('fullScreen')"
        :title="expanded ? t('exitFullScreen') : t('fullScreen')" @click.stop="expanded = !expanded; minimized = false">
        <n-icon :component="expanded ? CloseFullscreenRound : OpenInFullRound" />
      </button>
      <button type="button" class="km-compose__btn" :aria-label="t('close')" :title="t('closeTip')" @click.stop="close">
        <n-icon :component="CloseRound" />
      </button>
    </div>
    <div v-show="!minimized" class="km-compose__body">
      <SendMail @sent="onSent" />
    </div>
  </div>
</template>

<style scoped>
.km-compose {
  position: fixed;
  right: 24px;
  bottom: 0;
  z-index: 2000;
  display: flex;
  flex-direction: column;
  width: 560px;
  max-width: calc(100vw - 48px);
  height: min(640px, calc(100vh - 96px));
  border-radius: 12px 12px 0 0;
  background: var(--km-surface);
  box-shadow: var(--km-shadow);
  overflow: hidden;
}

.km-compose--min {
  width: 280px;
  height: auto;
}

.km-compose--max {
  top: 64px;
  right: 50%;
  bottom: auto;
  width: min(1000px, calc(100vw - 96px));
  height: calc(100vh - 128px);
  border-radius: 12px;
  transform: translateX(50%);
}

.km-compose__head {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 40px;
  padding: 0 8px 0 16px;
  background: var(--km-secondary);
  cursor: default;
}

.km-compose--min .km-compose__head {
  cursor: pointer;
}

.km-compose__title {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.km-compose__btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--km-muted);
  cursor: pointer;
  font-size: 18px;
}

.km-compose__btn:hover {
  background: var(--km-hover);
}

.km-compose__body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.km-compose__body :deep(.composer-card) {
  border-radius: 0;
}

@media (max-width: 767px) {
  .km-compose,
  .km-compose--max {
    inset: 0;
    width: 100%;
    max-width: none;
    height: 100%;
    border-radius: 0;
    transform: none;
  }

  .km-compose--min {
    inset: auto 0 0 0;
    height: auto;
  }
}
</style>
