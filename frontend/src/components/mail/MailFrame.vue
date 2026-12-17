<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { buildMailDocument } from '../../utils/mail-document'

// Shows an email body in a sandboxed iframe on a white page, in both themes.
// No allow-scripts: nothing in the email can run. allow-same-origin only lets
// this component measure the content height; without scripts it gives the
// email nothing. Links open in a new tab (allow-popups).
const props = defineProps({
  // Safe body HTML from prepareMailBody()
  body: { type: String, default: '' },
  showImages: { type: Boolean, default: false },
  title: { type: String, default: '' },
})

const frame = ref(null)
const height = ref(80)
let observer = null
let pollTimer = null

const srcdoc = computed(() => buildMailDocument(props.body, { showImages: props.showImages, title: props.title }))

const measure = () => {
  const doc = frame.value?.contentDocument
  if (!doc?.documentElement) return
  // Measure the body, not the document: the document is never shorter
  // than the frame, so a short email could never shrink it.
  const body = doc.body
  if (!body) return
  const next = Math.ceil(Math.max(body.getBoundingClientRect().height, body.scrollHeight)) + 2
  if (next && Math.abs(next - height.value) > 1) height.value = next
}

const cleanup = () => {
  observer?.disconnect()
  observer = null
  clearInterval(pollTimer)
}

const onLoad = () => {
  cleanup()
  measure()
  const doc = frame.value?.contentDocument
  if (!doc?.body) return
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(doc.body)
  }
  // Late images and fonts change the height after load.
  doc.addEventListener('load', measure, true)
  let ticks = 0
  pollTimer = setInterval(() => {
    measure()
    if (++ticks > 20) clearInterval(pollTimer)
  }, 250)
}

watch(srcdoc, () => { height.value = 80 })
onBeforeUnmount(cleanup)

defineExpose({
  print: () => frame.value?.contentWindow?.print(),
})
</script>

<template>
  <div class="km-frame">
    <iframe ref="frame" class="km-frame__iframe" :srcdoc="srcdoc" :style="{ height: `${height}px` }"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" referrerpolicy="no-referrer"
      :title="title" data-testid="mail-frame" @load="onLoad" />
  </div>
</template>

<style scoped>
.km-frame {
  background: #fff;
  border-radius: var(--km-radius-md);
  overflow: hidden;
}

.km-frame__iframe {
  display: block;
  width: 100%;
  min-height: 48px;
  border: 0;
  background: #fff;
  color-scheme: light;
}
</style>
