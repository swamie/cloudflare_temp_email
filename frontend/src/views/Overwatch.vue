<script setup>
// Overwatch accounts (kimolo addition, English only): ranks, copy email/password, one-click Battle.net login codes.
// Worker side: worker/src/ow_api. The page password is kept in this browser until "Lock".
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import { api } from '../api'

const message = useMessage()
const owAuth = useStorage('owAuth', '')
const passwordInput = ref('')
const unlocked = ref(false)
const accounts = ref([])
const showAdd = ref(false)
const adding = ref(false)
const form = ref({ battletag: '', email: '', password: '' })
const codes = ref({})   // account id -> code state
const timers = {}

const ROLES = [['tank', 'Tank'], ['damage', 'DPS'], ['support', 'Support'], ['open', '6v6']]
const DIVISION = { ultimate: 'Champion', grandmaster: 'Grandmaster' }
const rankName = (r) => (DIVISION[r.division] || r.division[0].toUpperCase() + r.division.slice(1)) + ' ' + r.tier
const time = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

const call = (path, body) => api.fetch(`/ow_api${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    body: body === undefined ? null : JSON.stringify(body),
    headers: { 'x-ow-auth': owAuth.value },
    showLoading: false,
})

const lock = () => {
    owAuth.value = ''
    unlocked.value = false
    accounts.value = []
}

const load = async () => {
    try {
        accounts.value = (await call('/accounts')).accounts
        unlocked.value = true
    } catch (e) {
        if (String(e.message).includes('[401]')) lock()
        message.error(e.message)
        return
    }
    updateRanks()
}

const unlock = async () => {
    owAuth.value = passwordInput.value
    passwordInput.value = ''
    await load()
}

// Two at a time: the rank API rate-limits, and the worker serves an hour-old copy without asking it.
const updateRanks = async () => {
    const queue = [...accounts.value]
    const worker = async () => {
        for (let a = queue.shift(); a; a = queue.shift()) {
            try {
                Object.assign(a, (await call(`/accounts/${a.id}/rank`, {})).account)
            } catch (e) {
                a.rankError = e.message.replace(/^\[\d+\]: /, '')
            }
        }
    }
    await Promise.all([worker(), worker()])
}

const addAccount = async () => {
    adding.value = true
    try {
        await call('/accounts', form.value)
        message.success(`Added ${form.value.battletag}`)
        form.value = { battletag: '', email: '', password: '' }
        showAdd.value = false
        await load()
    } catch (e) {
        message.error(e.message.replace(/^\[\d+\]: /, ''))
    } finally {
        adding.value = false
    }
}

const removeAccount = async (a) => {
    try {
        await call(`/accounts/${a.id}/delete`, {})
        accounts.value = accounts.value.filter(x => x.id !== a.id)
    } catch (e) {
        message.error(e.message)
    }
}

const copy = async (text, what) => {
    try {
        await navigator.clipboard.writeText(text)
        message.success(`${what} copied`)
    } catch {
        message.error('Copy failed: the browser blocked the clipboard')
    }
}

const copySecret = async (a, field) => {
    try {
        const { value } = await call(`/accounts/${a.id}/reveal`, { field })
        await copy(value, field === 'email' ? 'Email' : 'Password')
    } catch (e) {
        message.error(e.message)
    }
}

const stopWaiting = (id) => {
    clearTimeout(timers[id])
    delete timers[id]
}

// Checks every 4 seconds for 90 seconds, so you can press it first and then log in on Battle.net.
const getCode = async (a) => {
    stopWaiting(a.id)
    const deadline = Date.now() + 90_000
    const tick = async () => {
        let r
        try {
            r = await call(`/accounts/${a.id}/code`, {})
        } catch (e) {
            codes.value[a.id] = { status: 'error', text: e.message.replace(/^\[\d+\]: /, '') }
            return
        }
        if (r.status === 'none' && Date.now() < deadline) {
            codes.value[a.id] = { status: 'waiting' }
            timers[a.id] = setTimeout(tick, 4000)
            return
        }
        delete timers[a.id]
        codes.value[a.id] = r
    }
    await tick()
}

const cancelCode = (a) => {
    stopWaiting(a.id)
    delete codes.value[a.id]
}

onMounted(() => { if (owAuth.value) load() })
onBeforeUnmount(() => Object.keys(timers).forEach(stopWaiting))
</script>

<template>
    <div class="ow-page">
        <n-card v-if="!unlocked" class="ow-lock" title="Overwatch accounts">
            <n-form @submit.prevent="unlock">
                <n-form-item-row label="Page password">
                    <n-input v-model:value="passwordInput" type="password" show-password-on="click"
                        placeholder="Page password" @keydown.enter.prevent="unlock" />
                </n-form-item-row>
                <n-button type="primary" block :disabled="!passwordInput" @click="unlock">Open</n-button>
            </n-form>
        </n-card>

        <template v-else>
            <div class="ow-head">
                <h2>Overwatch accounts <span class="ow-count">{{ accounts.length }}</span></h2>
                <n-space>
                    <n-button type="primary" @click="showAdd = !showAdd">{{ showAdd ? 'Close' : 'Add account' }}</n-button>
                    <n-button @click="updateRanks">Update ranks</n-button>
                    <n-button quaternary @click="lock">Lock</n-button>
                </n-space>
            </div>

            <n-card v-if="showAdd" class="ow-add" title="Add account">
                <n-form @submit.prevent="addAccount">
                    <n-form-item-row label="Account name (BattleTag)">
                        <n-input v-model:value="form.battletag" placeholder="Name#1234" />
                    </n-form-item-row>
                    <n-form-item-row label="Email">
                        <n-input v-model:value="form.email" placeholder="name@kimolo.dev" />
                    </n-form-item-row>
                    <n-form-item-row label="Password">
                        <n-input v-model:value="form.password" type="password" show-password-on="click" />
                    </n-form-item-row>
                    <n-button type="primary" :loading="adding" @click="addAccount"
                        :disabled="!form.battletag || !form.email || !form.password">Save account</n-button>
                </n-form>
            </n-card>

            <n-empty v-if="!accounts.length" description="No accounts yet. Add one to start." />

            <div class="ow-grid">
                <n-card v-for="a in accounts" :key="a.id" size="small" class="ow-card">
                    <div class="ow-card-head">
                        <strong>{{ a.battletag }}</strong>
                        <n-popconfirm @positive-click="removeAccount(a)">
                            <template #trigger>
                                <n-button text size="small" class="ow-remove">Remove</n-button>
                            </template>
                            Remove {{ a.battletag }} from this list? The Battle.net account is not touched.
                        </n-popconfirm>
                    </div>

                    <ul class="ow-ranks">
                        <li v-if="a.rankError" class="ow-muted">{{ a.rankError }}</li>
                        <li v-else-if="!a.rank" class="ow-muted">Loading ranks...</li>
                        <li v-else-if="a.rank.error" class="ow-muted">{{ a.rank.error }}</li>
                        <template v-else>
                            <li v-for="[key, label] in ROLES" :key="key">
                                <span class="ow-role">{{ label }}</span>
                                <template v-if="a.rank[key]">
                                    <img :src="a.rank[key].rank_icon" alt="" width="22" height="22" class="ow-icon" />
                                    {{ rankName(a.rank[key]) }}
                                </template>
                                <span v-else class="ow-muted">Unranked</span>
                            </li>
                        </template>
                    </ul>

                    <div class="ow-secret">
                        <span class="ow-label">Email</span><code>{{ a.email_masked }}</code>
                        <n-button size="tiny" secondary @click="copySecret(a, 'email')">Copy</n-button>
                    </div>
                    <div class="ow-secret">
                        <span class="ow-label">Password</span><code>••••••••••••</code>
                        <n-button size="tiny" secondary @click="copySecret(a, 'password')">Copy</n-button>
                    </div>

                    <div class="ow-code">
                        <template v-if="codes[a.id]?.status === 'ok'">
                            <code class="ow-code-value">{{ codes[a.id].code }}</code>
                            <n-button size="small" type="primary" @click="copy(codes[a.id].code, 'Code')">Copy code</n-button>
                            <p class="ow-muted">Received {{ time(codes[a.id].received_at) }}, works until
                                {{ time(codes[a.id].received_at + 600000) }}.</p>
                        </template>
                        <template v-else-if="codes[a.id]?.status === 'waiting'">
                            <p>Waiting for Blizzard's email. Log in on Battle.net now.</p>
                            <n-button size="small" @click="cancelCode(a)">Stop</n-button>
                        </template>
                        <p v-else-if="codes[a.id]?.status === 'none'" class="ow-muted">
                            No login code in the last 10 minutes. Log in on Battle.net, then try again.</p>
                        <n-alert v-else-if="codes[a.id]?.status === 'paused'" type="warning" :show-icon="false">
                            Blizzard emailed about a change to this account at {{ time(codes[a.id].changed_at) }}.
                            Codes are paused until {{ time(codes[a.id].until) }}.
                        </n-alert>
                        <p v-else-if="codes[a.id]?.status === 'unreadable'" class="ow-muted">
                            A Blizzard email came in at {{ time(codes[a.id].received_at) }} but the code could not
                            be read. Open it in the inbox.</p>
                        <p v-else-if="codes[a.id]?.status === 'error'" class="ow-error">{{ codes[a.id].text }}</p>
                        <n-button v-if="codes[a.id]?.status !== 'waiting'" block @click="getCode(a)">
                            Get login code</n-button>
                    </div>
                </n-card>
            </div>
        </template>
    </div>
</template>

<style scoped>
.ow-page { max-width: 1100px; margin: 0 auto; padding: 16px; }
.ow-lock { max-width: 380px; margin: 48px auto; }
.ow-head { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.ow-head h2 { margin: 0; }
.ow-count { opacity: 0.6; font-weight: 400; margin-left: 6px; }
.ow-add { margin-bottom: 16px; max-width: 480px; }
.ow-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.ow-card-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
.ow-remove { opacity: 0.6; }
.ow-ranks { list-style: none; margin: 0 0 12px; padding: 0; }
.ow-ranks li { display: flex; align-items: center; gap: 8px; min-height: 28px; }
.ow-role { width: 64px; opacity: 0.7; }
.ow-icon { width: 22px; height: 22px; object-fit: contain; }
.ow-secret { display: flex; align-items: center; gap: 8px; margin-bottom: 6px; }
.ow-label { width: 64px; opacity: 0.7; }
.ow-secret code { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ow-code { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }
.ow-code p { margin: 0; }
.ow-code-value { font-size: 28px; letter-spacing: 4px; text-align: center; font-weight: 700; }
.ow-muted { opacity: 0.65; }
.ow-error { color: #e88080; }
</style>
