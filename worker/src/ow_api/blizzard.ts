// Which Blizzard emails the Overwatch page may take a login code from. No imports, so blizzard.check.mjs runs it in node.
//
// Blizzard writes each email in the account's language (English and Spanish seen), so nothing here depends on wording.
// What 13 real noreply@battle.net emails (Nov 2026) show:
//   - The security-code email puts the code in one <em> styled color #3ed500. No other email has that colour.
//   - A new-device login sends an alert ("...safe with a security check") and the code, in either order: alert then
//     code up to a minute later (Nov 13), or code then alert 2 seconds later (Nov 28, Spanish).
//   - Everything else (email verification, password / account change notices) has no code.
// Blizzard uses the same code email for logging in and for some account changes, and it does not say which.
// So: the newest code is shown only while no other kind of Blizzard email (a change) came in the last hour.

export type BlizzardMail = { at: number, subject: string, code: string | null };
export type CodeDecision =
    | { status: 'ok', code: string, received_at: number }
    | { status: 'paused', changed_at: number, until: number, subject: string }
    | { status: 'none' };

export const CODE_MAX_AGE_MS = 10 * 60_000;   // "The code will expire in 10 minutes"
export const CHANGE_PAUSE_MS = 60 * 60_000;   // no codes for an hour after a change email
const ALERT_BEFORE_CODE_MS = 2 * 60_000;      // a login alert sent before its code comes this much earlier at most
const ALERT_AFTER_CODE_MS = 30_000;           // ...or this much later; a real change notice took 2 minutes (Nov 13)
const LOGIN_ALERT_SUBJECT = /safe with a security check|segura con una verificaci/i;

// Only Blizzard's account mailer; newsletters from other Blizzard addresses are ignored.
export const isBlizzardSender = (source: string): boolean => (source || '').trim().toLowerCase() === 'noreply@battle.net';

// RFC 2047 encoded words (=?UTF-8?Q?...?= and =?UTF-8?B?...?=), as Blizzard uses for non-English subjects.
const decodeWords = (s: string): string => s.replace(/\?=\s+=\?/g, '?==?').replace(
    /=\?([^?]+)\?([QqBb])\?([^?]*)\?=/g, (_, charset: string, enc: string, text: string) => {
        const bytes = enc.toUpperCase() === 'B'
            ? Uint8Array.from(atob(text), ch => ch.charCodeAt(0))
            : Uint8Array.from(text.replace(/_/g, ' ').replace(/=([0-9A-Fa-f]{2})|[\s\S]/g,
                (m, hex) => String.fromCharCode(hex ? parseInt(hex, 16) : m.charCodeAt(0))), ch => ch.charCodeAt(0));
        try { return new TextDecoder(charset).decode(bytes); } catch { return text; }
    });

// Subject header of a raw RFC 822 message: folded lines joined, encoded words decoded.
export const subjectOf = (raw: string): string => {
    const head = raw.split(/\r?\n\r?\n/, 1)[0];
    const m = /^subject:[ \t]*(.*(?:\r?\n[ \t].*)*)/im.exec(head);
    return m ? decodeWords(m[1].replace(/\r?\n[ \t]+/g, ' ').trim()) : '';
};

// The code in the green <em>, read from the quoted-printable source (soft breaks and =3D undone). Null if none.
export const codeOf = (raw: string): string | null => {
    const html = raw.replace(/=\r?\n/g, '').replace(/=3D/gi, '=');
    const m = /<em\b[^>]*#3ed500[^>]*>\s*([A-Z0-9]{5,8})\s*<\/em>/i.exec(html);
    return m && /^[A-Z0-9]+$/.test(m[1]) ? m[1] : null;
};

// mails: this account's Blizzard emails from the last CHANGE_PAUSE_MS, any order.
export const decide = (mails: BlizzardMail[], now: number): CodeDecision => {
    const sorted = [...mails].sort((a, b) => a.at - b.at);
    const codes = sorted.filter(m => m.code);
    const isLoginAlert = (m: BlizzardMail) => LOGIN_ALERT_SUBJECT.test(m.subject)
        || codes.some(c => c.at - m.at <= ALERT_BEFORE_CODE_MS && m.at - c.at <= ALERT_AFTER_CODE_MS);
    const change = sorted.filter(m => !m.code && !isLoginAlert(m)).pop();
    if (change && now - change.at < CHANGE_PAUSE_MS) {
        return { status: 'paused', changed_at: change.at, until: change.at + CHANGE_PAUSE_MS, subject: change.subject };
    }
    const latest = codes.pop();
    if (latest && now - latest.at <= CODE_MAX_AGE_MS) return { status: 'ok', code: latest.code!, received_at: latest.at };
    return { status: 'none' };
};
