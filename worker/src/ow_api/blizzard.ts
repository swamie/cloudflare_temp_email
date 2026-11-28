// Which Blizzard emails the Overwatch page may take a code from. No imports, so blizzard.check.ts runs it in node.
//
// Seen from noreply@battle.net (Nov 2026):
//   "Battle.net Account Verification"   "Here's your security code: ABC123 ... verify your access to your account"
//   "Help us keep your Battle.net Account safe with a security check"   (login alert, no code)
//   "Battle.net Account Email Verification - Action Required"           (link, sent when the email is set)
//   "Battle.net Account - Password Change Notice" / "- Account Change Notice"
// Blizzard sends the same "Account Verification" code for logging in and for some account changes, and the email does
// not say which. So: only that one email type gives a code, and any mail that names a change pauses codes (see index.ts).

export type BlizzardKind = 'code' | 'change' | 'other';

const CODE_SUBJECT = 'battle.net account verification';
const CHANGE_WORDS = /change|password|reset|verification - action|e-?mail|authenticator|phone|sms|merge|recover|remove|unlink|attach|disable/;

export const isBlizzardSender = (source: string): boolean =>
    /@([a-z0-9-]+\.)*(battle\.net|blizzard\.com)$/.test((source || '').trim().toLowerCase());

// Subject header of a raw RFC 822 message (folded lines joined). Blizzard subjects are plain ASCII.
export const subjectOf = (raw: string): string => {
    const head = raw.split(/\r?\n\r?\n/, 1)[0];
    const m = /^subject:[ \t]*(.*(?:\r?\n[ \t].*)*)/im.exec(head);
    return m ? m[1].replace(/\r?\n[ \t]+/g, ' ').trim() : '';
};

export const kindOf = (subject: string): BlizzardKind => {
    const s = subject.trim().toLowerCase();
    if (s === CODE_SUBJECT) return 'code';
    return CHANGE_WORDS.test(s) ? 'change' : 'other';
};

// The code from a parsed "Account Verification" email. Unknown wording returns null: better no code than a wrong one.
export const codeFromBody = (text: string, html: string): string | null => {
    const plain = (text && text.trim() ? text : html.replace(/<[^>]+>/g, ' '))
        .replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ');
    if (!/verify your access to your account/i.test(plain)) return null;
    const m = /[Ss]ecurity code:?\s*([A-Z0-9]{5,8})(?![A-Za-z0-9])/.exec(plain);
    return m ? m[1] : null;
};
