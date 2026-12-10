// Overwatch accounts page (kimolo addition, not upstream): the owner's Battle.net accounts, their ranks from OverFast,
// and one-click login codes read from the Blizzard emails this worker already receives.
// Behind its own password (OW_PASSWORD secret) on top of the site password. Account passwords are stored encrypted.
import { Context, Hono } from 'hono';

import { resolveRawEmail } from '../gzip';
import { RawMailRow } from '../models';
import { getDomains } from '../utils';
import { BlizzardMail, CHANGE_PAUSE_MS, codeOf, decide, isBlizzardSender, subjectOf } from './blizzard';
import { parsePrediction } from './predicted';

export const api = new Hono<HonoCustomType>();
type Ctx = Context<HonoCustomType>;

const RANK_TTL_MIN = 60;       // OverFast caches profiles for an hour itself
const MAX_FAILS = 10;          // wrong page passwords per IP per 15 minutes
const ROLES = ['tank', 'damage', 'support', 'open'] as const;

const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const unb64 = (s: string) => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));
const utcMs = (sqlite: string) => Date.parse(sqlite.replace(' ', 'T') + 'Z');

let tableReady = false;
const ensureTable = async (db: D1Database) => {
    if (tableReady) return;
    // Created on first use. Older tables get the predicted column from db/2026-12-09-ow-predicted.sql.
    await db.prepare(`CREATE TABLE IF NOT EXISTS ow_accounts (
        id INTEGER PRIMARY KEY,
        battletag TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_enc TEXT NOT NULL,
        rank_json TEXT,
        rank_at DATETIME,
        predicted TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`).run();
    tableReady = true;
};

const sameSecret = async (a: string, b: string) => {
    const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', enc.encode(s))));
    return crypto.subtle.timingSafeEqual(x, y);
};

// AES-GCM key derived from JWT_SECRET: a copy of the database alone does not reveal the account passwords.
// ponytail: changing JWT_SECRET makes stored passwords unreadable (re-add them); a dedicated key var if that ever matters.
const aesKey = async (c: Ctx) => {
    const base = await crypto.subtle.importKey('raw', enc.encode(c.env.JWT_SECRET), 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('ow_accounts'), info: new Uint8Array() },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
};
const seal = async (c: Ctx, plain: string) => {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesKey(c), enc.encode(plain)));
    return b64(iv) + '.' + b64(ct);
};
const open = async (c: Ctx, sealed: string) => {
    const [iv, ct] = sealed.split('.').map(unb64);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, await aesKey(c), ct));
};

api.use('/ow_api/*', async (c, next) => {
    if (!c.env.OW_PASSWORD) {
        return c.json({ message: 'This page is off. Add the OW_PASSWORD secret to the worker to turn it on.' }, 503);
    }
    const failKey = `ow_fail:${c.req.header('cf-connecting-ip') || 'unknown'}`;
    const fails = Number(await c.env.KV?.get(failKey) || 0);
    if (fails >= MAX_FAILS) return c.json({ message: 'Too many wrong passwords. Try again in 15 minutes.' }, 429);
    if (!await sameSecret(c.req.header('x-ow-auth') || '', String(c.env.OW_PASSWORD))) {
        await c.env.KV?.put(failKey, String(fails + 1), { expirationTtl: 900 });
        return c.json({ message: 'Wrong page password' }, 401);
    }
    await ensureTable(c.env.DB);
    await next();
});

const getAccount = (c: Ctx) => c.env.DB.prepare(`SELECT * FROM ow_accounts WHERE id = ?`)
    .bind(Number(c.req.param('id'))).first<Record<string, string>>();

const publicRow = (r: Record<string, string>) => ({
    id: r.id,
    battletag: r.battletag,
    email_masked: '***@' + r.email.split('@')[1],
    rank: r.rank_json ? JSON.parse(r.rank_json) : null,
    rank_at: r.rank_at,
    predicted: r.predicted ? JSON.parse(r.predicted) : {},
});

api.get('/ow_api/accounts', async (c) => {
    const { results } = await c.env.DB.prepare(`SELECT * FROM ow_accounts ORDER BY battletag COLLATE NOCASE`)
        .all<Record<string, string>>();
    return c.json({ accounts: results.map(publicRow) });
});

api.post('/ow_api/accounts', async (c) => {
    const body = await c.req.json<{ battletag?: string, email?: string, password?: string }>();
    const battletag = (body.battletag || '').trim();
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    if (!/^[^#\s]{2,32}#\d{3,8}$/.test(battletag)) return c.json({ message: 'Name must be a BattleTag, like Name#1234' }, 400);
    if (!/^[^@\s]+@[^@\s]+$/.test(email)) return c.json({ message: 'Enter the email address' }, 400);
    const domains = getDomains(c).map(d => d.toLowerCase());
    if (!domains.includes(email.split('@')[1])) {
        return c.json({ message: `Codes only work for addresses on ${domains.join(', ')}` }, 400);
    }
    if (!password || password.length > 128) return c.json({ message: 'Enter the account password' }, 400);
    try {
        await c.env.DB.prepare(`INSERT INTO ow_accounts (battletag, email, password_enc) VALUES (?, ?, ?)`)
            .bind(battletag, email, await seal(c, password)).run();
    } catch (e) {
        if (String(e).includes('UNIQUE')) return c.json({ message: 'That email is already in the list' }, 409);
        throw e;
    }
    return c.json({ ok: true });
});

api.post('/ow_api/accounts/:id/delete', async (c) => {
    await c.env.DB.prepare(`DELETE FROM ow_accounts WHERE id = ?`).bind(Number(c.req.param('id'))).run();
    return c.json({ ok: true });
});

// Set or clear one role's predicted rank (body: role, rank, games, or clear). Only this route writes `predicted`;
// json_set/json_remove change one role in place, so two saves at once can't undo each other.
api.post('/ow_api/accounts/:id/predicted', async (c) => {
    const parsed = parsePrediction(await c.req.json());
    if ('error' in parsed) return c.json({ message: parsed.error }, 400);
    const path = `$.${parsed.role}`;
    const sql = parsed.value
        ? `UPDATE ow_accounts SET predicted = json_set(COALESCE(predicted, '{}'), ?, json(?)) WHERE id = ? RETURNING predicted`
        : `UPDATE ow_accounts SET predicted = json_remove(COALESCE(predicted, '{}'), ?) WHERE id = ? RETURNING predicted`;
    const args = parsed.value ? [path, JSON.stringify(parsed.value)] : [path];
    const row = await c.env.DB.prepare(sql).bind(...args, Number(c.req.param('id'))).first<{ predicted: string }>();
    if (!row) return c.json({ message: 'Account not found' }, 404);
    return c.json({ predicted: JSON.parse(row.predicted) });
});

// Full email or password, only when a copy button is pressed (the list never carries them).
api.post('/ow_api/accounts/:id/reveal', async (c) => {
    const row = await getAccount(c);
    if (!row) return c.json({ message: 'Account not found' }, 404);
    const { field } = await c.req.json<{ field?: string }>();
    if (field === 'email') return c.json({ value: row.email });
    if (field === 'password') return c.json({ value: await open(c, row.password_enc) });
    return c.json({ message: 'field must be email or password' }, 400);
});

// Newest login code for this account, or why there is none (rules in blizzard.ts). Reads only Blizzard's account
// mailer's emails to this account's address, from the last hour.
api.post('/ow_api/accounts/:id/code', async (c) => {
    const row = await getAccount(c);
    if (!row) return c.json({ message: 'Account not found' }, 404);
    const { results } = await c.env.DB.prepare(
        `SELECT * FROM raw_mails WHERE address = ? AND created_at >= datetime('now', ?) ORDER BY id DESC LIMIT 30`
    ).bind(row.email, `-${CHANGE_PAUSE_MS / 60_000} minutes`).all<RawMailRow & { source: string, created_at: string }>();
    const mails: BlizzardMail[] = [];
    for (const mail of results.filter(m => isBlizzardSender(m.source))) {
        const raw = await resolveRawEmail(mail);
        mails.push({ at: utcMs(mail.created_at), subject: subjectOf(raw), code: codeOf(raw) });
    }
    return c.json(decide(mails, Date.now()));
});

type RoleRank = { division: string, tier: number, rank_icon: string } | null;

// Ranks from OverFast (same API as the Ymir bot), cached on the row for an hour.
api.post('/ow_api/accounts/:id/rank', async (c) => {
    const row = await getAccount(c);
    if (!row) return c.json({ message: 'Account not found' }, 404);
    if (row.rank_json && row.rank_at && Date.now() - utcMs(row.rank_at) < RANK_TTL_MIN * 60_000) {
        return c.json({ account: publicRow(row) });
    }
    // A stuck rank API must not keep "Update ranks" spinning forever.
    const res = await fetch(`https://overfast-api.tekrop.fr/players/${encodeURIComponent(row.battletag.replace('#', '-'))}/summary`,
        { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!res) return c.json({ message: 'Rank API did not answer. Try again in a minute.' }, 504);
    let rank: Record<string, unknown>;
    if (res.status === 404) rank = { error: 'Profile not found' };
    else if (res.status === 429) return c.json({ message: 'Rank API is busy. Try again in a minute.' }, 429);
    else if (!res.ok) return c.json({ message: `Rank API failed (${res.status})` }, 502);
    else {
        const summary = await res.json<{ competitive?: { pc?: Record<string, RoleRank> | null } | null }>();
        const pc = summary.competitive?.pc;
        if (!pc) rank = { error: 'Private or unranked' };
        else {
            rank = Object.fromEntries(ROLES.map(r => {
                const v = pc[r];
                return [r, v ? { division: v.division, tier: v.tier, rank_icon: v.rank_icon } : null];
            }));
        }
    }
    await c.env.DB.prepare(`UPDATE ow_accounts SET rank_json = ?, rank_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .bind(JSON.stringify(rank), row.id).run();
    return c.json({ account: publicRow({ ...row, rank_json: JSON.stringify(rank), rank_at: new Date().toISOString() }) });
});
