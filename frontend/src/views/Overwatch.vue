<script>
// Copied emails, passwords and codes leave the clipboard after 2 minutes. A browser only lets a focused tab write
// the clipboard, so if this tab is in the background by then, it is cleared as soon as you come back to it.
let clearTimer = null
let clearPending = false
const wipeClipboard = () => navigator.clipboard.writeText('').then(() => { clearPending = false }, () => { clearPending = true })
if (typeof window !== 'undefined') window.addEventListener('focus', () => { if (clearPending) wipeClipboard() })
</script>

<script setup>
// Overwatch accounts (kimolo addition, English only): ranks, predicted ranks, copy email/password, one-click
// Battle.net login codes. Worker side: worker/src/ow_api. Only the page password is needed (the site password is
// skipped here, see AppShell.vue). It is kept in this browser until "Lock".
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import {
    ShieldOutlined, GpsFixedOutlined, LocalHospitalOutlined, EmailOutlined, KeyOutlined, PinOutlined,
    MoreHorizOutlined, SearchOutlined, RefreshOutlined, PersonAddOutlined, LockOutlined, CloseOutlined,
} from '@vicons/material'
import { api } from '../api'

const message = useMessage()
const owAuth = useStorage('owAuth', '')
const passwordInput = ref('')
const unlocked = ref(false)
const accounts = ref([])
const showAdd = ref(false)
const adding = ref(false)
const ranking = ref(false)
const form = ref({ battletag: '', email: '', password: '' })
const codes = ref({})   // account id -> code state
const timers = {}
const search = ref('')
// Hero portraits and the game's role icons, straight from OverFast (public, cached for a day). If it is down, the
// page falls back to letters and plain icons.
const heroes = ref([])
const roleIcons = ref({})
const loadGameArt = async () => {
    if (heroes.value.length) return
    try {
        const [h, r] = await Promise.all(['heroes', 'roles'].map(p =>
            fetch(`https://overfast-api.tekrop.fr/${p}`).then(res => res.ok ? res.json() : [])))
        heroes.value = h.filter(x => x.portrait)
        roleIcons.value = Object.fromEntries(r.map(x => [x.key, x.icon]))
    } catch { /* fallbacks stay */ }
}
// A random hero per account that stays the same between visits.
const portrait = (a) => heroes.value.length ? heroes.value[(a.id * 2654435761) % heroes.value.length].portrait : null
const filter = ref('all')

// 6v6 ("open") is left out: it is always unranked.
const ROLES = [['tank', 'Tank', ShieldOutlined], ['damage', 'DPS', GpsFixedOutlined], ['support', 'Support', LocalHospitalOutlined]]
// OverFast division names, lowest first. It calls Champion "ultimate".
const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond', 'master', 'grandmaster', 'ultimate']
const TIER = {
    bronze: { name: 'Bronze', short: 'Bro', color: '#b87333' },
    silver: { name: 'Silver', short: 'Sil', color: '#9ca3af' },
    gold: { name: 'Gold', short: 'Gold', color: '#f0a92e' },
    platinum: { name: 'Platinum', short: 'Plat', color: '#6fd3c7' },
    emerald: { name: 'Emerald', short: 'Em', color: '#22b55a' },
    diamond: { name: 'Diamond', short: 'Dia', color: '#4b8ef0' },
    master: { name: 'Master', short: 'Mas', color: '#a66cf0' },
    grandmaster: { name: 'Grandmaster', short: 'GM', color: '#e5533d' },
    ultimate: { name: 'Champion', short: 'Champ', color: '#ec4fa6' },
}
const tierOf = (name) => TIER[name.toLowerCase() === 'champion' ? 'ultimate' : name.toLowerCase()] || { color: 'var(--km-faint)' }
// Division 1 is the top of a tier, so Diamond 1 > Diamond 5 > Emerald 1. Unknown tiers sort just above unranked.
const score = (r) => r ? Math.max(TIERS.indexOf(r.division), 0) * 5 + (6 - r.tier) : 0
const tierInfo = (r) => TIER[r.division] || { name: r.division, short: r.division, color: 'var(--km-faint)' }
const bestOf = (a) => a.rank && !a.rank.error ? Math.max(...ROLES.map(([k]) => score(a.rank[k]))) : 0

const notFound = (a) => a.rank?.error === 'Profile not found'
const loadingRanks = (a) => !a.rank && !a.rankError
const isRanked = (a) => bestOf(a) > 0
const time = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const clean = (e) => String(e.message).replace(/^\[\d+\]: /, '')

const counts = computed(() => ({
    all: accounts.value.length,
    ranked: accounts.value.filter(isRanked).length,
    unranked: accounts.value.filter(a => !isRanked(a) && !notFound(a)).length,
    notFound: accounts.value.filter(notFound).length,
}))
const attention = computed(() => accounts.value.filter(a => notFound(a) || a.rankError).length)
const top = computed(() => {
    let best = null
    for (const a of accounts.value) {
        for (const [k] of ROLES) {
            const r = a.rank && !a.rank.error && a.rank[k]
            if (r && (!best || score(r) > score(best.r))) best = { r, a }
        }
    }
    return best
})

const shown = computed(() => {
    const q = search.value.trim().toLowerCase()
    return accounts.value
        .filter(a => !q || a.battletag.toLowerCase().includes(q))
        .filter(a => filter.value === 'all'
            || (filter.value === 'ranked' && isRanked(a))
            || (filter.value === 'unranked' && !isRanked(a) && !notFound(a))
            || (filter.value === 'notFound' && notFound(a)))
        .sort((x, y) => bestOf(y) - bestOf(x) || x.battletag.localeCompare(y.battletag, undefined, { sensitivity: 'base' }))
})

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
        loadGameArt()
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
    ranking.value = true
    const queue = [...accounts.value]
    const worker = async () => {
        for (let a = queue.shift(); a; a = queue.shift()) {
            try {
                const { predicted, ...account } = (await call(`/accounts/${a.id}/rank`, {})).account
                delete a.rankError
                Object.assign(a, account)   // not `predicted`: one saved meanwhile must not be replaced by an older copy
            } catch (e) {
                a.rankError = clean(e)
            }
        }
    }
    await Promise.all([worker(), worker()])
    ranking.value = false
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
        message.error(clean(e))
    } finally {
        adding.value = false
    }
}

const removing = ref(null)
const removeAccount = async () => {
    const a = removing.value
    removing.value = null
    try {
        await call(`/accounts/${a.id}/delete`, {})
        accounts.value = accounts.value.filter(x => x.id !== a.id)
        message.success(`Removed ${a.battletag}`)
    } catch (e) {
        message.error(e.message)
    }
}

const copy = async (text, what) => {
    try {
        await navigator.clipboard.writeText(text)
        clearTimeout(clearTimer)
        clearPending = false
        clearTimer = setTimeout(wipeClipboard, 120_000)
        message.success(`${what} copied for 2 min`)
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
            codes.value[a.id] = { status: 'error', text: clean(e) }
            return
        }
        if (r.status === 'none' && Date.now() < deadline) {
            codes.value[a.id] = { status: 'waiting' }
            timers[a.id] = setTimeout(tick, 4000)
            return
        }
        delete timers[a.id]
        codes.value[a.id] = r
        if (r.status === 'ok') message.success(`Login code ${r.code}`)
    }
    await tick()
}

const cancelCode = (a) => {
    stopWaiting(a.id)
    delete codes.value[a.id]
}

// --- Predicted ranks: typed by hand per role, saved on the server (worker/src/ow_api/predicted.ts checks them too).
const RANK_RE = /^\s*(bronze|silver|gold|platinum|emerald|diamond|master|grandmaster|champion|ultimate)\s*([1-5])\s*$/i
const predicting = ref(null)   // { a, role, label, rank, games, error, saving }
const openPredict = (a, role, label) => {
    const p = a.predicted?.[role]
    predicting.value = { a, role, label, rank: p?.rank || '', games: p?.games ?? 0, error: '', saving: false, had: !!p }
}
const rankError = computed(() => {
    const p = predicting.value
    if (!p || !p.rank.trim() || RANK_RE.test(p.rank)) return ''
    return 'Type a tier and a division 1-5, like Platinum 4'
})
const savePredict = async (clear) => {
    const p = predicting.value
    if (!clear && (!RANK_RE.test(p.rank) || !Number.isInteger(p.games) || p.games < 0)) {
        p.error = !RANK_RE.test(p.rank) ? 'Type a tier and a division 1-5, like Platinum 4' : 'Games must be 0 or more'
        return
    }
    p.saving = true
    try {
        const { predicted } = await call(`/accounts/${p.a.id}/predicted`, clear
            ? { role: p.role, clear: true }
            : { role: p.role, rank: p.rank, games: p.games })
        p.a.predicted = predicted
        predicting.value = null
        message.success(clear ? 'Prediction cleared' : 'Prediction saved')
    } catch (e) {
        p.error = clean(e)
        p.saving = false
    }
}

const accountMenu = [{ label: 'Remove…', key: 'remove' }]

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
            <h2 class="ow-title">Overwatch accounts</h2>

            <div class="ow-stats">
                <div class="ow-stat">
                    <span class="ow-stat-label">Accounts</span>
                    <strong>{{ counts.all }}</strong>
                </div>
                <div class="ow-stat">
                    <span class="ow-stat-label">Ranked</span>
                    <strong>{{ counts.ranked }}</strong>
                </div>
                <div class="ow-stat">
                    <span class="ow-stat-label">Highest rank</span>
                    <strong v-if="top" class="ow-stat-rank">
                        <img v-if="top.r.rank_icon" class="ow-rank-icon" :src="top.r.rank_icon" alt="" />
                        <span v-else class="ow-dot" :style="{ background: tierInfo(top.r).color }" />
                        {{ tierInfo(top.r).name }} {{ top.r.tier }}
                        <span class="ow-stat-sub">{{ top.a.battletag.split('#')[0] }}</span>
                    </strong>
                    <strong v-else class="ow-muted">—</strong>
                </div>
                <div class="ow-stat" :class="{ 'ow-stat-warn': attention }">
                    <span class="ow-stat-label">Needs attention</span>
                    <strong>{{ attention }}</strong>
                </div>
            </div>

            <div class="ow-toolbar">
                <n-input v-model:value="search" clearable placeholder="Search BattleTag" class="ow-search">
                    <template #prefix><n-icon :component="SearchOutlined" /></template>
                </n-input>
                <div class="ow-chips">
                    <n-tag v-for="[key, label] in [['all', 'All'], ['ranked', 'Ranked'], ['unranked', 'Unranked'], ['notFound', 'Not found']]"
                        :key="key" checkable :checked="filter === key" @update:checked="filter = key">
                        {{ label }} <span class="ow-chip-count">{{ counts[key] }}</span>
                    </n-tag>
                </div>
                <n-space class="ow-actions-top" :size="8">
                    <n-button :loading="ranking" @click="updateRanks">
                        <template #icon><n-icon :component="RefreshOutlined" /></template>Update ranks</n-button>
                    <n-button type="primary" @click="showAdd = true">
                        <template #icon><n-icon :component="PersonAddOutlined" /></template>Add account</n-button>
                    <n-button quaternary @click="lock">
                        <template #icon><n-icon :component="LockOutlined" /></template>Lock</n-button>
                </n-space>
            </div>

            <n-empty v-if="!accounts.length" description="No accounts yet. Add one to start." class="ow-empty" />
            <n-empty v-else-if="!shown.length" description="No accounts match." class="ow-empty" />

            <div v-else class="ow-list">
                <div class="ow-row ow-head-row">
                    <span>Account</span>
                    <span v-for="[key, label, icon] in ROLES" :key="key" class="ow-role-head">
                        <span v-if="roleIcons[key]" class="ow-role-icon" :style="{ '--icon': `url(${roleIcons[key]})` }" />
                        <n-icon v-else :component="icon" :size="16" />{{ label }}
                    </span>
                    <span />
                </div>

                <template v-for="a in shown" :key="a.id">
                    <div class="ow-row" :class="{ 'ow-row-dim': !isRanked(a) && !loadingRanks(a) }">
                        <div class="ow-name">
                            <img v-if="portrait(a)" class="ow-avatar" :src="portrait(a)" alt="" loading="lazy" />
                            <span v-else class="ow-avatar">{{ a.battletag[0].toUpperCase() }}</span>
                            <div class="ow-name-text">
                                <span class="ow-tag-line">{{ a.battletag.split('#')[0] }}<span class="ow-hash">#{{ a.battletag.split('#')[1] }}</span></span>
                                <span v-if="notFound(a)" class="ow-badge">Profile private or not found</span>
                                <span v-else-if="a.rankError" class="ow-error ow-small">{{ a.rankError }}</span>
                            </div>
                        </div>

                        <div v-if="loadingRanks(a)" class="ow-loading">
                            <n-spin :size="14" /> Loading ranks…
                        </div>
                        <template v-else>
                            <div v-for="[key, label] in ROLES" :key="key" class="ow-cell">
                                <span class="ow-cell-role">{{ label }}</span>
                                <span v-if="a.rank && !a.rank.error && a.rank[key]" class="ow-rank"
                                    :title="`${tierInfo(a.rank[key]).name} ${a.rank[key].tier}`">
                                    <img v-if="a.rank[key].rank_icon" class="ow-rank-icon" :src="a.rank[key].rank_icon" alt="" />
                                    <span v-else class="ow-dot" :style="{ background: tierInfo(a.rank[key]).color }" />
                                    {{ tierInfo(a.rank[key]).short }} {{ a.rank[key].tier }}
                                </span>
                                <span v-else class="ow-rank ow-muted">—</span>
                                <button v-if="a.predicted?.[key]" type="button" class="ow-pred"
                                    title="Edit predicted rank" @click="openPredict(a, key, label)">
                                    <span class="ow-dot ow-dot-muted"
                                        :style="{ background: tierOf(a.predicted[key].rank.split(' ')[0]).color }" />
                                    Predicted {{ a.predicted[key].rank }}
                                    <span class="ow-muted">· {{ a.predicted[key].games }} {{ a.predicted[key].games === 1 ? 'game' : 'games' }}</span>
                                </button>
                                <button v-else type="button" class="ow-pred-add" @click="openPredict(a, key, label)">
                                    + Predicted</button>
                            </div>
                        </template>

                        <div class="ow-row-actions">
                            <n-tooltip>
                                <template #trigger>
                                    <n-button secondary size="small" aria-label="Copy email" @click="copySecret(a, 'email')">
                                        <template #icon><n-icon :component="EmailOutlined" /></template><span class="ow-btn-text">Email</span></n-button>
                                </template>
                                Copy email ({{ a.email_masked }}), clears in 2 min
                            </n-tooltip>
                            <n-tooltip>
                                <template #trigger>
                                    <n-button secondary size="small" aria-label="Copy password" @click="copySecret(a, 'password')">
                                        <template #icon><n-icon :component="KeyOutlined" /></template><span class="ow-btn-text">Password</span></n-button>
                                </template>
                                Copy password, clears in 2 min
                            </n-tooltip>
                            <n-tooltip>
                                <template #trigger>
                                    <n-button secondary size="small" aria-label="Get login code"
                                        :loading="codes[a.id]?.status === 'waiting'" @click="getCode(a)">
                                        <template #icon><n-icon :component="PinOutlined" /></template><span class="ow-btn-text">Code</span></n-button>
                                </template>
                                Get the Battle.net login code
                            </n-tooltip>
                            <n-dropdown trigger="click" :options="accountMenu" @select="removing = a">
                                <n-button quaternary circle size="small" aria-label="More">
                                    <template #icon><n-icon :component="MoreHorizOutlined" /></template></n-button>
                            </n-dropdown>
                        </div>
                    </div>

                    <div v-if="codes[a.id]" class="ow-code">
                        <template v-if="codes[a.id].status === 'ok'">
                            <code class="ow-code-value">{{ codes[a.id].code }}</code>
                            <n-button size="small" type="primary" @click="copy(codes[a.id].code, 'Code')">Copy code</n-button>
                            <span class="ow-muted ow-small">Received {{ time(codes[a.id].received_at) }}, works until
                                {{ time(codes[a.id].received_at + 600000) }}.</span>
                        </template>
                        <template v-else-if="codes[a.id].status === 'waiting'">
                            <n-spin :size="14" />
                            <span>Waiting for Blizzard's email. Log in on Battle.net now.</span>
                        </template>
                        <span v-else-if="codes[a.id].status === 'none'" class="ow-muted">
                            No login code in the last 10 minutes. Log in on Battle.net, then try again.</span>
                        <span v-else-if="codes[a.id].status === 'paused'" class="ow-warn">
                            Blizzard sent "{{ codes[a.id].subject }}" at {{ time(codes[a.id].changed_at) }}, which
                            can mean the account was changed. Codes are paused until {{ time(codes[a.id].until) }}.</span>
                        <span v-else-if="codes[a.id].status === 'error'" class="ow-error">{{ codes[a.id].text }}</span>
                        <n-button quaternary circle size="tiny" class="ow-code-close"
                            :aria-label="codes[a.id].status === 'waiting' ? 'Stop' : 'Close'" @click="cancelCode(a)">
                            <template #icon><n-icon :component="CloseOutlined" /></template></n-button>
                    </div>
                </template>
            </div>
        </template>

        <n-modal v-model:show="showAdd" preset="card" title="Add account" style="max-width: 420px">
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
                <n-button type="primary" block :loading="adding" @click="addAccount"
                    :disabled="!form.battletag || !form.email || !form.password">Save account</n-button>
            </n-form>
        </n-modal>

        <n-modal :show="!!removing" preset="dialog" style="max-width: 420px" type="warning" :title="`Remove ${removing?.battletag}?`"
            positive-text="Remove" negative-text="Cancel" @positive-click="removeAccount"
            @negative-click="removing = null" @update:show="v => { if (!v) removing = null }">
            It is removed from this list only. The Battle.net account is not touched.
        </n-modal>

        <n-modal :show="!!predicting" preset="card" style="max-width: 420px"
            :title="predicting ? `Predicted ${predicting.label} rank · ${predicting.a.battletag.split('#')[0]}` : ''"
            @update:show="v => { if (!v) predicting = null }">
            <n-form v-if="predicting" @submit.prevent="savePredict(false)">
                <n-form-item label="Rank" :validation-status="rankError ? 'error' : undefined" :feedback="rankError">
                    <n-input v-model:value="predicting.rank" placeholder="Platinum 4" autofocus
                        @keydown.enter.prevent="savePredict(false)" @input="predicting.error = ''" />
                </n-form-item>
                <n-form-item label="Placement games done">
                    <n-input-number v-model:value="predicting.games" :min="0" :precision="0" :show-button="true"
                        style="width: 100%" @update:value="predicting.error = ''" />
                </n-form-item>
                <p v-if="predicting.error" class="ow-error ow-small">{{ predicting.error }}</p>
                <div class="ow-modal-actions">
                    <n-button v-if="predicting.had" quaternary type="error" :disabled="predicting.saving"
                        @click="savePredict(true)">Clear</n-button>
                    <span class="ow-grow" />
                    <n-button @click="predicting = null">Cancel</n-button>
                    <n-button type="primary" :loading="predicting.saving" @click="savePredict(false)">Save</n-button>
                </div>
            </n-form>
        </n-modal>
    </div>
</template>

<style scoped>
.ow-page { max-width: 1240px; margin: 0 auto; padding: 16px; }
.ow-lock { max-width: 380px; margin: 48px auto; }
.ow-title { margin: 0 0 14px; font: 700 26px var(--km-font-display); }
.ow-muted { color: var(--km-faint); }
.ow-small { font-size: 12px; }
.ow-error { color: var(--km-error); }
.ow-warn { color: var(--km-warning); }
.ow-grow { flex: 1; }

/* summary strip */
.ow-stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 14px; }
.ow-stat { background: var(--km-surface); border: 1px solid var(--km-line-soft); border-radius: var(--km-radius-md);
    padding: 10px 14px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.ow-stat strong { font: 700 22px var(--km-font-display); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ow-stat-label { font-size: 12px; color: var(--km-muted); }
.ow-stat-rank { display: flex; align-items: center; gap: 7px; font-size: 18px !important; }
.ow-stat-sub { font: 400 13px var(--km-font-body); color: var(--km-faint); overflow: hidden; text-overflow: ellipsis; }
.ow-stat-warn strong { color: var(--km-warning); }

/* search, chips, buttons */
.ow-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-bottom: 12px; }
.ow-search { width: 220px; }
.ow-chips { display: flex; gap: 6px; flex-wrap: wrap; }
.ow-chip-count { opacity: 0.6; margin-left: 2px; }
.ow-actions-top { margin-left: auto; }
.ow-empty { margin: 40px 0; }

/* the list */
.ow-list { background: var(--km-surface); border: 1px solid var(--km-line-soft); border-radius: var(--km-radius-lg); overflow: hidden; }
.ow-row { display: grid; grid-template-columns: minmax(190px, 1.3fr) repeat(3, minmax(130px, 1fr)) 300px;
    align-items: center; gap: 10px; padding: 10px 14px; border-top: 1px solid var(--km-line-soft); }
.ow-row:first-child { border-top: 0; }
.ow-head-row { font-size: 12px; font-weight: 600; color: var(--km-muted); text-transform: uppercase; letter-spacing: 0.04em;
    padding-top: 8px; padding-bottom: 8px; background: var(--km-raised); }
.ow-role-head { display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
.ow-role-icon { width: 16px; height: 16px; background: currentColor; mask: var(--icon) center / contain no-repeat; }
.ow-row:not(.ow-head-row):hover { background: var(--km-accent-soft); }
.ow-row-dim .ow-tag-line, .ow-row-dim .ow-avatar { opacity: 0.6; }

.ow-name { display: flex; align-items: center; gap: 10px; min-width: 0; }
.ow-avatar { flex: none; width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
    background: var(--km-accent-soft); color: var(--km-accent); font-weight: 700; object-fit: cover; }
.ow-name-text { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-width: 0; }
.ow-tag-line { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.ow-hash { color: var(--km-faint); font-weight: 400; }
.ow-badge { font-size: 11px; font-weight: 600; color: var(--km-warning); border: 1px solid currentColor;
    border-radius: var(--km-radius-pill); padding: 0 8px; white-space: nowrap; }

.ow-loading { grid-column: 2 / 5; display: flex; align-items: center; gap: 8px; color: var(--km-muted); font-size: 13px; }
.ow-cell { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; text-align: center; }
.ow-loading { justify-content: center; }
.ow-rank-icon { flex: none; width: 22px; height: 22px; object-fit: contain; }
.ow-cell-role { display: none; }
.ow-rank { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; font-variant-numeric: tabular-nums; }
.ow-dot { flex: none; width: 9px; height: 9px; border-radius: 50%; }
.ow-dot-muted { opacity: 0.45; width: 7px; height: 7px; }

.ow-pred, .ow-pred-add { font: inherit; font-size: 11.5px; cursor: pointer; border-radius: var(--km-radius-sm);
    padding: 1px 6px; background: none; color: var(--km-muted); text-align: left; max-width: 100%; }
.ow-pred { display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-style: italic; border: 1px dashed var(--km-line); line-height: 1.5; }
.ow-pred .ow-dot { display: inline-block; margin-right: 4px; vertical-align: 1px; }
.ow-pred:hover { border-color: var(--km-accent); color: var(--km-text); }
.ow-pred-add { border: 1px dashed transparent; color: var(--km-faint); opacity: 0; transition: opacity 0.15s; }
.ow-row:hover .ow-pred-add, .ow-pred-add:focus-visible { opacity: 1; }
.ow-pred-add:hover { border-color: var(--km-line); color: var(--km-accent); }
@media (hover: none) { .ow-pred-add { opacity: 1; } }

.ow-row-actions { display: flex; gap: 6px; justify-content: flex-end; }

.ow-code { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 14px 10px 56px;
    background: var(--km-raised); border-top: 1px dashed var(--km-line-soft); font-size: 13px; }
.ow-code-value { font-size: 22px; letter-spacing: 4px; font-weight: 700; color: var(--km-accent); }
.ow-code-close { margin-left: auto; }

.ow-modal-actions { display: flex; gap: 8px; align-items: center; }

/* medium screens: icon-only action buttons */
@media (max-width: 1160px) {
    .ow-row { grid-template-columns: minmax(170px, 1.2fr) repeat(3, minmax(120px, 1fr)) 156px; }
    .ow-btn-text { display: none; }
}

/* narrow screens: every account becomes a stacked card */
@media (max-width: 760px) {
    .ow-stats { grid-template-columns: repeat(2, 1fr); }
    .ow-search { width: 100%; }
    .ow-actions-top { margin-left: 0; }
    .ow-row { display: flex; flex-wrap: wrap; align-items: flex-start; row-gap: 10px; }
    .ow-row.ow-head-row { display: none; }
    .ow-row:nth-child(2) { border-top: 0; }
    .ow-name { flex: 1 1 calc(100% - 150px); align-self: center; }
    .ow-stat-sub { display: none; }
    .ow-row-actions { flex: none; }
    .ow-cell { order: 2; flex: 1 1 calc(33% - 10px); }
    .ow-loading { order: 2; flex: 1 1 100%; }
    .ow-cell-role { display: block; font-size: 11px; text-transform: uppercase; color: var(--km-faint); letter-spacing: 0.04em; }
    .ow-code { padding-left: 14px; }
    .ow-btn-text { display: none; }
    .ow-row-actions { gap: 4px; }
}
</style>
