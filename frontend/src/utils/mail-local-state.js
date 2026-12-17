import { createGlobalState, useStorage } from '@vueuse/core'

// Stars, and read/unread when the server does not track it, live only in this
// browser's localStorage, keyed by mailbox address:
//   { "me@example.com": { since: "2026-12-17 00:00:00", read: [12, 14], unread: [9], starred: [14] } }
// `since` is set the first time an address is seen here, so older mail does not
// all show up as unread at once.
const MAX_IDS = 2000

const nowUtc = () => new Date().toISOString().replace('T', ' ').slice(0, 19)

export const useMailLocalState = createGlobalState(() => {
    const store = useStorage('mailLocalState', {})

    const entry = (address) => {
        const key = (address || '').toLowerCase() || '_'
        if (!store.value[key]) {
            store.value[key] = { since: nowUtc(), read: [], unread: [], starred: [] }
        }
        const e = store.value[key]
        e.read ||= []
        e.unread ||= []
        e.starred ||= []
        return e
    }

    const addId = (list, id) => {
        if (!list.includes(id)) list.push(id)
        if (list.length > MAX_IDS) list.splice(0, list.length - MAX_IDS)
    }
    const removeId = (list, id) => {
        const i = list.indexOf(id)
        if (i >= 0) list.splice(i, 1)
    }

    const isStarred = (mail) => entry(mail.address).starred.includes(mail.id)

    const setStarred = (mail, starred) => {
        const e = entry(mail.address)
        if (starred) addId(e.starred, mail.id)
        else removeId(e.starred, mail.id)
    }

    // Local read state, used when the server does not track it.
    const isLocallyUnread = (mail) => {
        const e = entry(mail.address)
        if (e.unread.includes(mail.id)) return true
        if (e.read.includes(mail.id)) return false
        return !!mail.created_at && mail.created_at > e.since
    }

    const setLocallyRead = (mail, read) => {
        const e = entry(mail.address)
        if (read) {
            removeId(e.unread, mail.id)
            addId(e.read, mail.id)
        } else {
            removeId(e.read, mail.id)
            addId(e.unread, mail.id)
        }
    }

    const forget = (mail) => {
        const e = entry(mail.address)
        removeId(e.read, mail.id)
        removeId(e.unread, mail.id)
        removeId(e.starred, mail.id)
    }

    return { store, isStarred, setStarred, isLocallyUnread, setLocallyRead, forget }
})
