<script setup>
import { useScopedI18n } from '@/i18n/app'
import { CloseRound } from '@vicons/material'
import { useSnackbar } from '../../utils/snackbar'

const { visible, text, actionLabel, hide, runAction } = useSnackbar()
const { t } = useScopedI18n('components.Snackbar')
</script>

<template>
  <transition name="km-snack">
    <div v-if="visible" class="km-snack" role="status" aria-live="polite" data-testid="snackbar">
      <span class="km-snack__text">{{ text }}</span>
      <button v-if="actionLabel" type="button" class="km-snack__action" @click="runAction">{{ actionLabel }}</button>
      <button type="button" class="km-snack__close" :aria-label="t('close')" @click="hide">
        <n-icon :component="CloseRound" />
      </button>
    </div>
  </transition>
</template>

<style scoped>
.km-snack {
  position: fixed;
  left: 24px;
  bottom: 24px;
  z-index: 3000;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 288px;
  max-width: min(568px, calc(100vw - 48px));
  min-height: 48px;
  padding: 6px 8px 6px 16px;
  box-sizing: border-box;
  border-radius: var(--km-radius-sm);
  background: var(--km-snackbar);
  color: var(--km-on-snackbar);
  box-shadow: 0 3px 5px -1px rgba(0, 0, 0, .2), 0 6px 10px 0 rgba(0, 0, 0, .14), 0 1px 18px 0 rgba(0, 0, 0, .12);
  font-size: 14px;
}

.km-snack__text {
  flex: 1;
  overflow-wrap: anywhere;
}

.km-snack__action {
  padding: 8px;
  border: 0;
  background: none;
  color: var(--km-snackbar-action);
  font: 500 14px var(--km-font-body);
  cursor: pointer;
}

.km-snack__close {
  display: inline-flex;
  padding: 8px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: inherit;
  cursor: pointer;
  font-size: 18px;
}

.km-snack-enter-active,
.km-snack-leave-active {
  transition: opacity 0.15s, transform 0.15s;
}

.km-snack-enter-from,
.km-snack-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 767px) {
  .km-snack {
    left: 8px;
    right: 8px;
    bottom: 80px;
    max-width: none;
  }
}
</style>
