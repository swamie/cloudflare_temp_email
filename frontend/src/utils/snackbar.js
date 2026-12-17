import { ref } from 'vue'
import { createGlobalState } from '@vueuse/core'

// Bottom-left message bar ("Code copied", "Conversation deleted").
// One message at a time; a new one replaces the old one.
export const useSnackbar = createGlobalState(() => {
    const visible = ref(false)
    const text = ref('')
    const actionLabel = ref('')
    let action = null
    let timer = null

    const hide = () => {
        visible.value = false
        clearTimeout(timer)
    }

    const show = (message, options = {}) => {
        clearTimeout(timer)
        text.value = message
        actionLabel.value = options.actionLabel || ''
        action = options.action || null
        visible.value = true
        timer = setTimeout(hide, options.duration ?? 4000)
    }

    const runAction = () => {
        const fn = action
        hide()
        if (fn) fn()
    }

    return { visible, text, actionLabel, show, hide, runAction }
})
