/**
 * Rule-based extraction of a verification code (OTP) or magic sign-in link
 * from an email. Pure and dependency-free: no AI, no network, no DOM needed
 * (HTML is handled with regexes so it runs in any environment).
 *
 * Philosophy: a wrong code is worse than no code, so every candidate has to
 * earn its score and clearly beat any competing value.
 */

/** Minimum aggregated score for a code to be returned. */
export const MIN_SCORE = 5;
/** Required lead of the best value over the second-best different value. */
export const MARGIN = 3;

/**
 * @typedef {{ type: 'code', value: string, score: number, source: 'subject'|'body' }} CodeResult
 * @typedef {{ type: 'link', value: string, label: string }} LinkResult
 * @typedef {CodeResult|LinkResult|null} ExtractResult
 */

// ---------------------------------------------------------------- HTML → text

const ENTITIES = {
    nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", copy: '©', reg: '®', trade: '™',
    euro: '€', pound: '£', yen: '¥', cent: '¢', mdash: '—', ndash: '–', hellip: '…', middot: '·',
    bull: '•', laquo: '«', raquo: '»', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”',
    zwnj: '', zwj: '', lrm: '', rlm: '', shy: '', ensp: ' ', emsp: ' ', thinsp: ' ',
};
const INVISIBLE_RE = /[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g;
const VOID_TAGS = new Set(['img', 'br', 'hr', 'input', 'meta', 'link', 'area', 'base', 'col', 'wbr', 'source']);

/** Decode named (common set) and numeric HTML entities. */
function decodeEntities(s) {
    return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);?/gi, (m, e) => {
        if (e[0] === '#') {
            const cp = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            try { return String.fromCodePoint(cp); } catch { return m; }
        }
        // Named entities need the trailing ';' so query strings like "&copy=1" survive.
        const v = ENTITIES[e.toLowerCase()];
        return v !== undefined && m.endsWith(';') ? v : m;
    });
}

/** True when a tag's attributes hide it (preheaders, tracking, display:none...). */
function isHiddenAttrs(attrs) {
    if (!attrs) return false;
    if (/display\s*:\s*none|visibility\s*:\s*hidden|aria-hidden\s*=\s*["']?true/i.test(attrs)) return true;
    if (/(?:font-size|max-height|opacity)\s*:\s*0+(?:\.0+)?(?![\d.])/i.test(attrs)) return true;
    // bare `hidden` attribute (ignore "overflow:hidden" inside quoted values)
    return /(?:^|\s)hidden(?=[\s=/]|$)/i.test(attrs.replace(/(["'])[\s\S]*?\1/g, '""'));
}

/** Remove non-visible parts: comments, head/style/script and hidden elements. */
function stripInvisibleHtml(html) {
    const s = String(html)
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(head|style|script|title|noscript|template)\b[\s\S]*?<\/\1\s*>/gi, '');
    const open = /<([a-z][a-z0-9]*)\b([^>]*)>/gi;
    let out = '', last = 0, m;
    while ((m = open.exec(s))) {
        if (!isHiddenAttrs(m[2])) continue;
        out += s.slice(last, m.index);
        const tag = m[1].toLowerCase();
        let end = open.lastIndex;
        if (!VOID_TAGS.has(tag) && !/\/\s*$/.test(m[2])) {
            // find the matching close tag, honouring nesting of the same tag
            const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
            re.lastIndex = end;
            let depth = 1, t;
            while ((t = re.exec(s))) {
                depth += t[1] ? -1 : 1;
                if (!depth) { end = re.lastIndex; break; }
            }
        }
        last = open.lastIndex = end;
    }
    return out + s.slice(last);
}

/** Collapse whitespace per line, drop invisible chars, keep line structure. */
function normalizeText(s) {
    return String(s)
        .replace(/\r\n?/g, '\n')
        .replace(INVISIBLE_RE, '')
        .replace(/[ \t\f\v\u00a0\u2000-\u200a\u202f\u205f\u3000]+/g, ' ')
        .split('\n').map((l) => l.trim()).join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * Convert an HTML email body to visible plain text (regex based).
 * @param {string} html
 * @returns {string}
 */
export function htmlToText(html) {
    if (!html) return '';
    const s = stripInvisibleHtml(html)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(?:p|div|tr|td|th|li|h[1-6]|table|ul|ol|blockquote|section|article|header|footer|center|pre|dt|dd)\s*>/gi, '\n')
        .replace(/<(?:p|div|tr|li|h[1-6]|table)\b[^>]*>/gi, '\n')
        .replace(/<[^>]*>/g, '');
    return normalizeText(decodeEntities(s));
}

// ---------------------------------------------------------------- keywords

const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const byLen = (a, b) => b.length - a.length;
/** Build a keyword regex: Latin/Cyrillic words get letter boundaries, CJK do not. */
function kwRegex(words, cjk = []) {
    const parts = [`(?<![\\p{L}\\p{N}])(?:${words.sort(byLen).map(esc).join('|')})(?![\\p{L}])`];
    if (cjk.length) parts.push(`(?:${cjk.sort(byLen).map(esc).join('|')})`);
    return new RegExp(parts.join('|'), 'giu');
}

const POS_KW_RE = kwRegex([
    'security code', 'verification code', 'confirmation code', 'login code', 'sign-in code', 'access code',
    'authentication code', 'auth code', 'one-time password', 'one-time passcode', 'one-time code', 'one-time',
    'one time password', 'one time', 'code', 'codes', 'verification', 'verify', 'otp', 'passcode', 'pin',
    'sign-in', 'sign in', 'signin', 'login', 'log in', 'log-in', '2fa', 'mfa', 'two-factor', 'two factor',
    '2-step', 'authentication', 'authenticate', 'confirm', 'código', 'codigo', 'verificación', 'verificacion',
    'verificação', 'verificacao', 'bestätigungscode', 'sicherheitscode', 'anmeldecode', 'verifizierungscode',
    'vérification', 'код', 'кода', 'кодом', 'подтверждения', 'kod', 'kodu', 'kode', 'kód',
], ['验证码', '驗證碼', '校验码', '校驗碼', '动态码', '動態', '动态', '認証コード', '確認コード', 'コード', '인증번호', '인증 코드']);

const NEG_KW_RE = kwRegex([
    'order', 'invoice', 'receipt', 'ref', 'reference', 'ticket', 'case', 'claim', 'account', 'acct', 'customer',
    'member', 'transaction', 'tracking', 'shipment', 'booking', 'reservation', 'confirmation number',
    'confirmation no', 'policy', 'id', 'no', 'nr', 'number', 'ending', 'ending in', 'ends in', 'zip',
    'postcode', 'postal', 'box', 'suite', 'ste', 'unit', 'apt', 'tel', 'telephone', 'phone', 'call', 'fax',
    'mobile', 'cell', 'price', 'total', 'subtotal', 'amount', 'balance', 'cost', 'sku', 'model', 'serial',
    'item', 'version', 'build', 'room', 'flight', 'seat', 'gate', 'page', 'step', 'promo', 'coupon',
    'discount', 'voucher', 'gift card', 'referral', 'since', 'year',
]);
// "zip code", "promo code"… : the word "code" here is not an OTP keyword
const CODE_COMPOUND_RE = /(?:zip|postal|post|area|country|promo|promotional|coupon|discount|referral|gift|source|qr|bar|invite|invitation|voucher|tax|swift|sort|product|item|style|colou?r|error|status|dress)[\s-]*$/i;
const PROMO_RE = /promo|coupon|discount|voucher|gift\s*card|referral|redeem/i;
const IMMEDIATE_GAP_RE = /^[\s)\]"'“”»:：\-–—=]*(?:(?:is|es|est|ist|é|är|was|是|为|為|は)[\s:：\-–—=]*)?$/iu;
const AFTER_LINK_RE = /^[\s"'”»]*(?:is|est|ist|es|é|är|是|为|為|は)(?![\p{L}])/iu;
const MONTH_RE = /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\b/i;
const STREET_AFTER_RE = /^\s+(?:[A-Z][\w.']*\s+){0,4}(?:street|st|avenue|ave|road|rd|boulevard|blvd|way|drive|dr|lane|ln|parkway|pkwy|place|pl|court|ct|square|sq|plaza|highway|hwy)\b/i;

/** Positive and negative keyword hits for one text. */
function keywordHits(text) {
    const pos = [], neg = [];
    for (const m of text.matchAll(POS_KW_RE)) {
        const hit = { start: m.index, end: m.index + m[0].length };
        const isCodeWord = /^(?:code|codes|código|codigo|kod|kode)$/i.test(m[0]);
        if (isCodeWord && CODE_COMPOUND_RE.test(text.slice(Math.max(0, m.index - 20), m.index))) neg.push(hit);
        else pos.push(hit);
    }
    for (const m of text.matchAll(NEG_KW_RE)) neg.push({ start: m.index, end: m.index + m[0].length });
    const byEnd = (a, b) => a.end - b.end;
    return { pos: pos.sort(byEnd), neg: neg.sort(byEnd) };
}

// ---------------------------------------------------------------- candidates

const BOUND_L = '(?<![A-Za-z0-9_])';
const BOUND_R = '(?![A-Za-z0-9_])';
const DIGITS_RE = new RegExp(`${BOUND_L}\\d{4,8}${BOUND_R}`, 'g');
const ALNUM_RE = new RegExp(`${BOUND_L}[A-Z0-9]{5,10}${BOUND_R}`, 'g');
const SPLIT_RE = new RegExp(`${BOUND_L}([A-Z0-9]{2,5})([ -])([A-Z0-9]{2,5})${BOUND_R}`, 'g');

/** Find raw candidates: 4-8 digits, 5-10 uppercase alnum, and "123 456" / "ABC-123" splits. */
function findCandidates(text) {
    const out = [];
    for (const m of text.matchAll(DIGITS_RE)) {
        out.push({ value: m[0], start: m.index, end: m.index + m[0].length, kind: 'digits' });
    }
    for (const m of text.matchAll(ALNUM_RE)) {
        const v = m[0];
        const hasDigit = /\d/.test(v), hasLetter = /[A-Z]/.test(v);
        if (!hasLetter) continue; // pure digits handled above
        if (hasDigit || v.length === 5) {
            out.push({ value: v, start: m.index, end: m.index + v.length, kind: hasDigit ? 'alnum' : 'alpha' });
        }
    }
    for (const m of text.matchAll(SPLIT_RE)) {
        const [, a, sep, b] = m;
        const v = a + b;
        const digits = /^\d+$/.test(v);
        // space joins only digit groups; letters need a dash ("ABC-123")
        if (digits ? v.length < 6 || v.length > 8 : sep !== '-' || !/\d/.test(v) || !/[A-Z]/.test(v) || v.length > 10) continue;
        // year-month ("2024-05") or year ranges ("1996-2024")
        if (digits && /^(?:19|20)\d\d$/.test(a) && (/^(?:0?[1-9]|1[0-2])$/.test(b) || /^(?:19|20)\d\d$/.test(b))) continue;
        out.push({ value: v, start: m.index, end: m.index + m[0].length, kind: digits ? 'digits' : 'alnum', split: true });
    }
    return out;
}

/** Hard rejection rules: URLs, emails, phones, prices, dates, zips, colours… */
function isRejected(text, c, mailId) {
    if (mailId != null && String(mailId) === c.value) return true;
    const before = text.slice(Math.max(0, c.start - 40), c.start);
    const after = text.slice(c.end, c.end + 40);
    const prev = before.slice(-1), prev2 = before.slice(-2, -1), next = after[0] || '', next2 = after[1] || '';
    // inside a URL / email token
    const token = text.slice(Math.max(0, c.start - 300), c.start).match(/\S*$/)[0] +
        text.slice(c.start, c.end + 300).match(/^\S*/)[0];
    if (/:\/\/|www\.|@/i.test(token)) return true;
    // adjacent URL / query / id / hex / percent characters
    if ('/?=&@_#\\+%'.includes(prev) && prev) return true;
    if ('/?=&@_%\\'.includes(next) && next) return true;
    if (prev === '.' && /[A-Za-z0-9]/.test(prev2)) return true;
    if (/[.,]/.test(next) && /\d/.test(next2)) return true;
    if ((prev === ':' && /\d/.test(prev2)) || (next === ':' && /\d/.test(next2))) return true; // times
    // copyright and currency
    if (/©|\(c\)|copyright/i.test(before.slice(-15))) return true;
    if (/(?:[$€£¥₹¢]|\b(?:usd|eur|gbp|rmb|cny|jpy|inr|rs\.?))\s?$/i.test(before)) return true;
    if (/^\s?(?:usd|eur|gbp|€|\$|元|円|руб|%)/i.test(after)) return true;
    // units / dimensions / times of day
    if (/^\s?(?:px|pt|em|rem|kb|mb|gb|tb|ms|mm|cm|km|kg|lbs?|am|pm|a\.m\.|p\.m\.|hrs?|uhr)\b/i.test(after)) return true;
    if (/^\s?[x×]\s?\d/i.test(after) || /\d\s?[x×]\s?$/i.test(before)) return true;
    // phone numbers / dates: chained digit groups ("1-800-555-0199", "2024-05-01", "(415) 555-0123")
    if (c.kind === 'digits') {
        if (/\d[ \t]*[-./][ \t]*$|\d\)[ \t]*$|\d{3,}[ \t]+$/.test(before)) return true;
        if (/^[ \t]*[-./(][ \t]*\d|^[ \t]+\d{3,}/.test(after)) return true;
        if (/\+[\d \t().-]*$/.test(before)) return true;
        if (c.value.length === 5 && /(?:^|[\s,])[A-Z]{2}\s+$/.test(before)) return true; // "CA 94107"
        if (STREET_AFTER_RE.test(after)) return true; // "1234 Market Street"
        if (/^(?:19|20)\d\d$/.test(c.value)) {
            const ctx = before.slice(-20) + ' ' + after.slice(0, 12);
            if (MONTH_RE.test(ctx) || /since|founded|est\.|年|\d{1,2}[/.-]\d{1,2}[/.-]?\s*$/i.test(ctx)) return true;
        }
    }
    // hex colour-ish values near colour words
    if (/^[0-9A-F]{6}$/i.test(c.value) && /colou?r|bg|background/i.test(before.slice(-15))) return true;
    return false;
}

/** Score one non-rejected candidate occurrence. */
function scoreCandidate(text, c, hits, emphasis, isSubject) {
    let score = c.kind === 'alpha' ? 0 : c.kind === 'alnum' ? 1 : c.value.length === 6 ? 2 : 1;
    const lastPos = hits.pos.filter((h) => h.end <= c.start).pop();
    const lastNeg = hits.neg.filter((h) => h.end <= c.start).pop();
    const nearPosBefore = lastPos && c.start - lastPos.end <= 60;
    const nearPos = nearPosBefore || hits.pos.some((h) => h.start >= c.end && h.start - c.end <= 60);
    if (nearPos) score += 3;
    // keyword right before ("code: 123456", "code is 123456")
    const immediate = lastPos && IMMEDIATE_GAP_RE.test(text.slice(lastPos.end, c.start));
    // value right before "is your … code"
    const after = text.slice(c.end, c.end + 60);
    const linked = AFTER_LINK_RE.test(after) && hits.pos.some((h) => h.start >= c.end && h.start - c.end <= 50);
    if (immediate || linked) score += 4;
    else if (/(?<![\p{L}])is\s*:?\s*$/iu.test(text.slice(Math.max(0, c.start - 6), c.start))) score += 1;
    // negative keyword closer than any positive one ("Order 123456", "Account ending 4821")
    if (lastNeg && (!lastPos || lastNeg.end > lastPos.end) && /^[^\n\d]{0,12}$/.test(text.slice(lastNeg.end, c.start))) score -= 6;
    if (PROMO_RE.test(text.slice(Math.max(0, c.start - 60), c.end + 60))) score -= 4;
    if (c.kind === 'digits' && /^(?:19|20)\d\d$/.test(c.value)) score -= 3; // looks like a year
    if (!isSubject) {
        const ls = text.lastIndexOf('\n', c.start - 1) + 1;
        const le = text.indexOf('\n', c.end);
        const ownLine = text.slice(ls, le < 0 ? text.length : le).trim() === text.slice(c.start, c.end);
        if (ownLine) score += 2;
        // all-letter Steam-style codes: only on their own line with a keyword just above
        if (c.kind === 'alpha' && !(ownLine && nearPosBefore)) return null;
        score += emphasis.get(c.value) || 0;
    } else {
        if (c.kind === 'alpha') return null;
        if (hits.pos.length) score += 3; // keyword in subject: strong signal
    }
    return score;
}

// ---------------------------------------------------------------- HTML emphasis

/** Map normalized element text → bonus for bold/big/spaced/boxed elements. */
function htmlEmphasis(html) {
    const flags = new Map();
    if (!html) return new Map();
    const re = /<(b|strong|h[1-6]|td|th|div|span|p|font|code|pre|center)\b([^>]*)>/gi;
    let m;
    while ((m = re.exec(html))) {
        const tag = m[1].toLowerCase(), attrs = m[2];
        const rest = html.slice(re.lastIndex, re.lastIndex + 600);
        const close = new RegExp(`</${tag}\\s*>`, 'i').exec(rest);
        if (!close) continue;
        const txt = decodeEntities(rest.slice(0, close.index).replace(/<[^>]*>/g, ''))
            .replace(INVISIBLE_RE, '').replace(/[\s\u00a0-]+/g, '');
        if (txt.length < 4 || txt.length > 10) continue;
        const f = flags.get(txt) || new Set();
        if (/^(?:b|strong|h[1-3]|code|pre)$/.test(tag)) f.add('bold');
        const fs = attrs.match(/font-size\s*:\s*(\d+(?:\.\d+)?)\s*(px|pt|em|rem|%)?/i);
        if (fs) {
            const n = parseFloat(fs[1]), u = (fs[2] || 'px').toLowerCase();
            const px = u === 'pt' ? n * 4 / 3 : u === 'em' || u === 'rem' ? n * 16 : u === '%' ? n * 0.16 : n;
            if (px >= 18) f.add('big');
        }
        if (/font-size\s*:\s*x+-large|size\s*=\s*["']?[5-7]/i.test(attrs)) f.add('big');
        if (/letter-spacing\s*:\s*(?!0|normal)/i.test(attrs)) f.add('spacing');
        if (/^(?:td|th|div|span|p)$/.test(tag) &&
            /background(?:-color)?\s*:\s*(?!none|transparent)|border(?:-[a-z]+)?\s*:\s*(?!none|0)|bgcolor\s*=|border\s*=\s*["']?[1-9]/i.test(attrs)) {
            f.add('box');
        }
        flags.set(txt, f);
    }
    const out = new Map();
    for (const [k, f] of flags) {
        const b = (f.has('bold') ? 1 : 0) + (f.has('big') ? 2 : 0) + (f.has('spacing') ? 1 : 0) + (f.has('box') ? 1 : 0);
        if (b) out.set(k, Math.min(3, b));
    }
    return out;
}

// ---------------------------------------------------------------- magic links

const LINK_LABEL_RE = /sign[\s-]?in|log[\s-]?in|verify|confirm|activate|magic\s*link|continue|iniciar\s+sesi[oó]n|acceder|anmelden|einloggen|bestätigen|verifizieren|aktivieren|se\s+connecter|vérifier|confirmer|войти|подтвердить|登录|登入|验证|驗證|ログイン|確認/iu;
const LINK_EXCLUDE_RE = /unsubscribe|opt[\s-]?out|privacy|help|support|terms|preferences|policy|feedback|report|abmelden|desuscri|darse de baja|отпис|退订|退訂/i;
const AUTH_WORDS_RE = /sign[\s-]?in|log[\s-]?in|verif|confirm|activat|magic link|anmeld|bestätig|войти|登录|验证/i;

/** Find exactly one distinct sign-in / verify link. */
function findMagicLink(html, text, subject) {
    const found = new Map();
    if (html) {
        for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
            const href = decodeEntities((m[1].match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i) || []).slice(1).find(Boolean) || '').trim();
            if (!/^https?:\/\//i.test(href)) continue;
            const aria = decodeEntities((m[1].match(/(?:aria-label|title)\s*=\s*(?:"([^"]*)"|'([^']*)')/i) || []).slice(1).find(Boolean) || '');
            const label = htmlToText(m[2]).replace(/\s+/g, ' ').trim() || aria.trim();
            if (!label || label.length > 60 || /^https?:/i.test(label)) continue;
            if (!LINK_LABEL_RE.test(label) && !LINK_LABEL_RE.test(aria)) continue;
            if (LINK_EXCLUDE_RE.test(label) || LINK_EXCLUDE_RE.test(href)) continue;
            // a lone "Continue" only counts when the mail is about signing in / verifying
            if (/^continue/i.test(label) && !AUTH_WORDS_RE.test(`${subject}\n${text}`)) continue;
            if (!found.has(href)) found.set(href, label);
        }
    } else if (text) {
        for (const m of text.matchAll(/https?:\/\/[^\s<>"'()[\]]+/gi)) {
            const url = m[0].replace(/[.,;:!?]+$/, '');
            const cue = text.slice(Math.max(0, m.index - 100), m.index).match(new RegExp(LINK_LABEL_RE.source, 'giu'));
            if (!cue || LINK_EXCLUDE_RE.test(url) || LINK_EXCLUDE_RE.test(text.slice(Math.max(0, m.index - 40), m.index))) continue;
            if (!found.has(url)) found.set(url, cue[cue.length - 1]);
        }
    }
    if (found.size !== 1) return null;
    const [[value, label]] = found;
    return { type: 'link', value, label };
}

// ---------------------------------------------------------------- main API

/**
 * Find the verification code (or magic sign-in link) in an email.
 * @param {{ subject?: string, text?: string, html?: string, mailId?: string|number|null }} [mail]
 * @returns {ExtractResult}
 */
export function extractCode({ subject = '', text = '', html = '', mailId = null } = {}) {
    const cleanHtml = html ? stripInvisibleHtml(html) : '';
    const body = text && text.trim() ? normalizeText(text) : htmlToText(cleanHtml);
    const subj = normalizeText(decodeEntities(subject || '')).replace(/\n/g, ' ');
    const emphasis = htmlEmphasis(cleanHtml);

    /** @type {Map<string, {value: string, best: number, source: string, count: number, sources: Set<string>}>} */
    const groups = new Map();
    for (const [src, t] of [['subject', subj], ['body', body]]) {
        if (!t) continue;
        const hits = keywordHits(t);
        for (const c of findCandidates(t)) {
            if (isRejected(t, c, mailId)) continue;
            const s = scoreCandidate(t, c, hits, emphasis, src === 'subject');
            if (s === null) continue;
            const g = groups.get(c.value) || { value: c.value, best: -Infinity, source: src, count: 0, sources: new Set() };
            if (s > g.best) { g.best = s; g.source = src; }
            if (s > 0) { g.count++; g.sources.add(src); }
            groups.set(c.value, g);
        }
    }

    // merge repeated values: reinforcement + subject/body agreement
    const ranked = [...groups.values()].map((g) => ({
        ...g,
        score: g.best + Math.min(2, Math.max(0, g.count - 1)) + (g.sources.size === 2 ? 2 : 0),
    })).sort((a, b) => b.score - a.score);

    const [top, second] = ranked;
    if (top && top.score >= MIN_SCORE && (!second || top.score - second.score >= MARGIN)) {
        return { type: 'code', value: top.value, score: top.score, source: /** @type {any} */ (top.source) };
    }
    return findMagicLink(cleanHtml, body, subj);
}

const cache = new Map();
const CACHE_LIMIT = 1000;

/**
 * Cached extractCode for a parsed mail object ({ id, subject, text, message|html }).
 * Results are memoized per mail.id in memory; mails without an id are not cached.
 * @param {{ id?: string|number, subject?: string, text?: string, message?: string, html?: string }} mail
 * @returns {ExtractResult}
 */
export function getCachedCode(mail) {
    if (!mail) return null;
    const id = mail.id;
    if (id != null && cache.has(id)) return cache.get(id);
    const raw = mail.html || mail.message || '';
    const isHtml = /<[a-z!][^>]*>/i.test(raw);
    // With an HTML body, read the HTML: the parser's "text" for HTML-only
    // mail is tag-stripped with no line breaks, which hides codes that sit
    // on their own line. htmlToText keeps the breaks and drops hidden text.
    const result = extractCode({
        subject: mail.subject || '',
        text: isHtml ? '' : (mail.text || raw),
        html: isHtml ? raw : '',
        mailId: id ?? null,
    });
    if (id != null) {
        if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
        cache.set(id, result);
    }
    return result;
}

/** Drop all cached results. */
export function clearCodeCache() {
    cache.clear();
}
